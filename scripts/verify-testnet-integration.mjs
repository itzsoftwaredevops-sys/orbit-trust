#!/usr/bin/env node
/**
 * ORBIT TRUST — Live Stellar Testnet Integration & Verification Suite (Phase 2)
 *
 * Executes real transactions against the deployed AgentRegistry, PolicyManager,
 * and TrustEscrow contracts on Stellar Testnet using real Testnet XLM SAC
 * (small stroop amounts), verifies every transaction hash and contract event
 * via Soroban RPC, and writes public evidence to
 * deployments/testnet/integration-evidence.json.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  Address,
  KeypairTestnetSigner,
  OrbitStellarClient,
  nativeToScVal,
} from '../packages/stellar-client/dist/index.js';

const REPO_ROOT = process.cwd();
const MANIFEST_PATH = resolve(REPO_ROOT, 'deployments/testnet/deployment-manifest.json');
const EVIDENCE_PATH = resolve(REPO_ROOT, 'deployments/testnet/integration-evidence.json');

function getIdentitySecret(name) {
  return execFileSync('stellar', ['keys', 'secret', name], { encoding: 'utf8' }).trim();
}

function getIdentityPublic(name) {
  return execFileSync('stellar', ['keys', 'address', name], { encoding: 'utf8' }).trim();
}

function randomBytes32ScVal() {
  const buf = randomBytes(32);
  return { hex: buf.toString('hex'), scVal: nativeToScVal(buf, { type: 'bytes' }) };
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function expectRejection(label, fn) {
  try {
    await fn();
  } catch (err) {
    return {
      step: label,
      rejectedAsExpected: true,
      errorCode: err?.code ?? 'ERROR',
      message: err instanceof Error ? err.message : String(err),
    };
  }
  throw new Error(`Expected "${label}" to be rejected, but it succeeded!`);
}

async function main() {
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const client = new OrbitStellarClient();
  const startLedgerInfo = await client.getLatestLedger();
  const startLedger = startLedgerInfo.sequence;

  const agentRegistryId = manifest.contracts.agentRegistry.contractId;
  const policyManagerId = manifest.contracts.policyManager.contractId;
  const trustEscrowId = manifest.contracts.trustEscrow.contractId;
  const xlmSacId = client.getNativeAssetContractId();

  const buyerPub = getIdentityPublic('orbit-buyer');
  const providerPub = getIdentityPublic('orbit-provider');
  const arbitratorPub = getIdentityPublic('orbit-arbitrator');

  const buyerSigner = new KeypairTestnetSigner(getIdentitySecret('orbit-buyer'));
  const providerSigner = new KeypairTestnetSigner(getIdentitySecret('orbit-provider'));
  const arbitratorSigner = new KeypairTestnetSigner(getIdentitySecret('orbit-arbitrator'));

  const transactions = [];
  const negativeChecks = [];

  async function runAndVerify(label, params) {
    console.log(`-> ${label}...`);
    const tx = await client.invokeContractWrite(params);
    const verified = await client.verifyTransaction(tx.hash);
    assert.equal(verified.status, 'SUCCESS', `${label} verification failed`);
    const record = {
      step: label,
      contractId: params.contractId,
      method: params.method,
      txHash: tx.hash,
      ledger: tx.ledger,
      status: verified.status,
      explorerUrl: tx.explorerUrl,
    };
    transactions.push(record);
    console.log(`   ✅ ${tx.hash} (ledger ${tx.ledger})`);
    return tx;
  }

  // =========================================================================
  // 1. AgentRegistry Live Verification
  // =========================================================================
  const buyerAgent = randomBytes32ScVal();
  const buyerKey1 = randomBytes32ScVal();
  const buyerKey2 = randomBytes32ScVal();
  const buyerMetaHash1 = randomBytes32ScVal();
  const buyerMetaHash2 = randomBytes32ScVal();

  await runAndVerify('AgentRegistry.register_agent (buyer)', {
    contractId: agentRegistryId,
    method: 'register_agent',
    args: [
      buyerAgent.scVal,
      Address.fromString(buyerPub).toScVal(),
      buyerKey1.scVal,
      nativeToScVal('https://orbit-trust.io/agents/testnet-buyer.json', { type: 'string' }),
      buyerMetaHash1.scVal,
    ],
    signer: buyerSigner,
  });

  const verifiedKey1 = await client.invokeContractRead({
    contractId: agentRegistryId,
    method: 'verify_agent',
    args: [buyerAgent.scVal, Address.fromString(buyerPub).toScVal(), buyerKey1.scVal],
    sourcePublicKey: buyerPub,
  });
  assert.equal(verifiedKey1, true, 'Buyer agent should verify with initial key');

  await runAndVerify('AgentRegistry.update_agent (buyer metadata)', {
    contractId: agentRegistryId,
    method: 'update_agent',
    args: [
      buyerAgent.scVal,
      nativeToScVal('https://orbit-trust.io/agents/testnet-buyer-v2.json', { type: 'string' }),
      buyerMetaHash2.scVal,
    ],
    signer: buyerSigner,
  });

  await runAndVerify('AgentRegistry.rotate_agent_key (buyer)', {
    contractId: agentRegistryId,
    method: 'rotate_agent_key',
    args: [buyerAgent.scVal, buyerKey2.scVal],
    signer: buyerSigner,
  });

  const oldKeyStillValid = await client.invokeContractRead({
    contractId: agentRegistryId,
    method: 'verify_agent',
    args: [buyerAgent.scVal, Address.fromString(buyerPub).toScVal(), buyerKey1.scVal],
    sourcePublicKey: buyerPub,
  });
  assert.equal(oldKeyStillValid, false, 'Old key must be invalid after rotation');

  const newKeyValid = await client.invokeContractRead({
    contractId: agentRegistryId,
    method: 'verify_agent',
    args: [buyerAgent.scVal, Address.fromString(buyerPub).toScVal(), buyerKey2.scVal],
    sourcePublicKey: buyerPub,
  });
  assert.equal(newKeyValid, true, 'New key must be valid after rotation');

  // Register disposable agent to verify permanent revocation + rejection
  const revocableAgent = randomBytes32ScVal();
  const revKey = randomBytes32ScVal();
  await runAndVerify('AgentRegistry.register_agent (disposable for revoke)', {
    contractId: agentRegistryId,
    method: 'register_agent',
    args: [
      revocableAgent.scVal,
      Address.fromString(buyerPub).toScVal(),
      revKey.scVal,
      nativeToScVal('https://orbit-trust.io/agents/disposable.json', { type: 'string' }),
      randomBytes32ScVal().scVal,
    ],
    signer: buyerSigner,
  });

  await runAndVerify('AgentRegistry.revoke_agent', {
    contractId: agentRegistryId,
    method: 'revoke_agent',
    args: [revocableAgent.scVal, Address.fromString(buyerPub).toScVal()],
    signer: buyerSigner,
  });

  negativeChecks.push(
    await expectRejection('AgentRegistry.reactivate_agent (revoked agent rejected)', () =>
      client.invokeContractWrite({
        contractId: agentRegistryId,
        method: 'reactivate_agent',
        args: [revocableAgent.scVal, Address.fromString(buyerPub).toScVal()],
        signer: buyerSigner,
      })
    )
  );

  // Register provider agent
  const providerAgent = randomBytes32ScVal();
  await runAndVerify('AgentRegistry.register_agent (provider)', {
    contractId: agentRegistryId,
    method: 'register_agent',
    args: [
      providerAgent.scVal,
      Address.fromString(providerPub).toScVal(),
      randomBytes32ScVal().scVal,
      nativeToScVal('https://orbit-trust.io/agents/testnet-provider.json', { type: 'string' }),
      randomBytes32ScVal().scVal,
    ],
    signer: providerSigner,
  });

  // =========================================================================
  // 2. PolicyManager Live Verification
  // =========================================================================
  const policyId = randomBytes32ScVal();
  const nowSec = Math.floor(Date.now() / 1000);
  const validFrom = BigInt(nowSec - 60);
  const expiresAt = BigInt(nowSec + 3600);
  const maxPerTx = 10_000_000n; // 1 XLM
  const maxCumulative = 15_000_000n; // 1.5 XLM

  await runAndVerify('PolicyManager.create_policy', {
    contractId: policyManagerId,
    method: 'create_policy',
    args: [
      policyId.scVal,
      buyerAgent.scVal,
      Address.fromString(buyerPub).toScVal(),
      Address.fromString(xlmSacId).toScVal(),
      nativeToScVal(maxPerTx, { type: 'i128' }),
      nativeToScVal(maxCumulative, { type: 'i128' }),
      nativeToScVal([Address.fromString(providerPub)], { type: 'vec' }),
      nativeToScVal(validFrom, { type: 'u64' }),
      nativeToScVal(expiresAt, { type: 'u64' }),
    ],
    signer: buyerSigner,
  });

  const checkOk = await client.invokeContractRead({
    contractId: policyManagerId,
    method: 'check_policy',
    args: [
      policyId.scVal,
      Address.fromString(xlmSacId).toScVal(),
      Address.fromString(providerPub).toScVal(),
      nativeToScVal(10_000_000n, { type: 'i128' }),
    ],
    sourcePublicKey: buyerPub,
  });
  assert.equal(checkOk, true, 'check_policy should authorize 1 XLM within 1.5 XLM quota');

  const req1 = randomBytes32ScVal();
  await runAndVerify('PolicyManager.authorize_spend (reserve 1 XLM)', {
    contractId: policyManagerId,
    method: 'authorize_spend',
    args: [
      policyId.scVal,
      req1.scVal,
      Address.fromString(buyerPub).toScVal(),
      Address.fromString(xlmSacId).toScVal(),
      Address.fromString(providerPub).toScVal(),
      nativeToScVal(10_000_000n, { type: 'i128' }),
    ],
    signer: buyerSigner,
  });

  await runAndVerify('PolicyManager.record_spend (commit 1 XLM)', {
    contractId: policyManagerId,
    method: 'record_spend',
    args: [req1.scVal, Address.fromString(buyerPub).toScVal()],
    signer: buyerSigner,
  });

  const policyAfterSpend = await client.invokeContractRead({
    contractId: policyManagerId,
    method: 'get_policy',
    args: [policyId.scVal],
    sourcePublicKey: buyerPub,
  });
  assert.equal(BigInt(policyAfterSpend.spent_amount), 10_000_000n);
  assert.equal(BigInt(policyAfterSpend.reserved_amount), 0n);

  // Attempt exceeding cumulative quota (1 + 1 = 2 XLM > 1.5 XLM) -> rejected
  negativeChecks.push(
    await expectRejection('PolicyManager.authorize_spend (exceeds cumulative quota rejected)', () =>
      client.invokeContractWrite({
        contractId: policyManagerId,
        method: 'authorize_spend',
        args: [
          policyId.scVal,
          randomBytes32ScVal().scVal,
          Address.fromString(buyerPub).toScVal(),
          Address.fromString(xlmSacId).toScVal(),
          Address.fromString(providerPub).toScVal(),
          nativeToScVal(10_000_000n, { type: 'i128' }),
        ],
        signer: buyerSigner,
      })
    )
  );

  // Revoke policy & verify subsequent check is rejected
  await runAndVerify('PolicyManager.revoke_policy', {
    contractId: policyManagerId,
    method: 'revoke_policy',
    args: [policyId.scVal, Address.fromString(buyerPub).toScVal()],
    signer: buyerSigner,
  });

  negativeChecks.push(
    await expectRejection('PolicyManager.check_policy (revoked policy rejected)', () =>
      client.invokeContractRead({
        contractId: policyManagerId,
        method: 'check_policy',
        args: [
          policyId.scVal,
          Address.fromString(xlmSacId).toScVal(),
          Address.fromString(providerPub).toScVal(),
          nativeToScVal(1_000_000n, { type: 'i128' }),
        ],
        sourcePublicKey: buyerPub,
      })
    )
  );

  // =========================================================================
  // 3A. TrustEscrow Happy Path Settlement (1 XLM real Testnet XLM SAC)
  // =========================================================================
  const agreementHappy = randomBytes32ScVal();
  const escrowDeadline = BigInt(Math.floor(Date.now() / 1000) + 3600);

  await runAndVerify('TrustEscrow.create_agreement (happy path, 1 XLM)', {
    contractId: trustEscrowId,
    method: 'create_agreement',
    args: [
      agreementHappy.scVal,
      buyerAgent.scVal,
      providerAgent.scVal,
      Address.fromString(buyerPub).toScVal(),
      Address.fromString(providerPub).toScVal(),
      Address.fromString(arbitratorPub).toScVal(),
      Address.fromString(xlmSacId).toScVal(),
      nativeToScVal(10_000_000n, { type: 'i128' }),
      randomBytes32ScVal().scVal,
      randomBytes32ScVal().scVal,
      nativeToScVal(escrowDeadline, { type: 'u64' }),
    ],
    signer: buyerSigner,
  });

  await runAndVerify('TrustEscrow.fund_escrow (happy path, 1 XLM)', {
    contractId: trustEscrowId,
    method: 'fund_escrow',
    args: [agreementHappy.scVal],
    signer: buyerSigner,
  });

  await runAndVerify('TrustEscrow.start_execution (happy path)', {
    contractId: trustEscrowId,
    method: 'start_execution',
    args: [agreementHappy.scVal],
    signer: providerSigner,
  });

  await runAndVerify('TrustEscrow.submit_evidence (happy path)', {
    contractId: trustEscrowId,
    method: 'submit_evidence',
    args: [agreementHappy.scVal, randomBytes32ScVal().scVal],
    signer: providerSigner,
  });

  await runAndVerify('TrustEscrow.approve_delivery (happy path)', {
    contractId: trustEscrowId,
    method: 'approve_delivery',
    args: [agreementHappy.scVal, Address.fromString(buyerPub).toScVal()],
    signer: buyerSigner,
  });

  await runAndVerify('TrustEscrow.release_payment (happy path, 1 XLM settled)', {
    contractId: trustEscrowId,
    method: 'release_payment',
    args: [agreementHappy.scVal, Address.fromString(providerPub).toScVal()],
    signer: providerSigner,
  });

  const settledAgreement = await client.invokeContractRead({
    contractId: trustEscrowId,
    method: 'get_agreement',
    args: [agreementHappy.scVal],
    sourcePublicKey: buyerPub,
  });
  assert.equal(BigInt(settledAgreement.released_amount), 10_000_000n);

  // Second settlement must be rejected
  negativeChecks.push(
    await expectRejection('TrustEscrow.release_payment (double settlement rejected)', () =>
      client.invokeContractWrite({
        contractId: trustEscrowId,
        method: 'release_payment',
        args: [agreementHappy.scVal, Address.fromString(providerPub).toScVal()],
        signer: providerSigner,
      })
    )
  );

  // =========================================================================
  // 3B. TrustEscrow Dispute & Arbitrator Split Resolution (0.5 XLM)
  // =========================================================================
  const agreementDispute = randomBytes32ScVal();
  await runAndVerify('TrustEscrow.create_agreement (dispute path, 0.5 XLM)', {
    contractId: trustEscrowId,
    method: 'create_agreement',
    args: [
      agreementDispute.scVal,
      buyerAgent.scVal,
      providerAgent.scVal,
      Address.fromString(buyerPub).toScVal(),
      Address.fromString(providerPub).toScVal(),
      Address.fromString(arbitratorPub).toScVal(),
      Address.fromString(xlmSacId).toScVal(),
      nativeToScVal(5_000_000n, { type: 'i128' }),
      randomBytes32ScVal().scVal,
      randomBytes32ScVal().scVal,
      nativeToScVal(escrowDeadline, { type: 'u64' }),
    ],
    signer: buyerSigner,
  });

  await runAndVerify('TrustEscrow.fund_escrow (dispute path, 0.5 XLM)', {
    contractId: trustEscrowId,
    method: 'fund_escrow',
    args: [agreementDispute.scVal],
    signer: buyerSigner,
  });

  await runAndVerify('TrustEscrow.raise_dispute', {
    contractId: trustEscrowId,
    method: 'raise_dispute',
    args: [
      agreementDispute.scVal,
      Address.fromString(buyerPub).toScVal(),
      randomBytes32ScVal().scVal,
    ],
    signer: buyerSigner,
  });

  await runAndVerify('TrustEscrow.resolve_dispute (arbitrator 0.2/0.3 XLM split)', {
    contractId: trustEscrowId,
    method: 'resolve_dispute',
    args: [
      agreementDispute.scVal,
      nativeToScVal(2_000_000n, { type: 'i128' }),
      nativeToScVal(3_000_000n, { type: 'i128' }),
    ],
    signer: arbitratorSigner,
  });

  const resolvedDispute = await client.invokeContractRead({
    contractId: trustEscrowId,
    method: 'get_agreement',
    args: [agreementDispute.scVal],
    sourcePublicKey: buyerPub,
  });
  assert.equal(BigInt(resolvedDispute.refunded_amount), 2_000_000n);
  assert.equal(BigInt(resolvedDispute.released_amount), 3_000_000n);

  // =========================================================================
  // 3C. TrustEscrow Timeout Expiry Refund (0.2 XLM)
  // =========================================================================
  const agreementRefund = randomBytes32ScVal();
  const shortDeadlineSec = Math.floor(Date.now() / 1000) + 25;

  await runAndVerify('TrustEscrow.create_agreement (timeout refund path, 0.2 XLM)', {
    contractId: trustEscrowId,
    method: 'create_agreement',
    args: [
      agreementRefund.scVal,
      buyerAgent.scVal,
      providerAgent.scVal,
      Address.fromString(buyerPub).toScVal(),
      Address.fromString(providerPub).toScVal(),
      Address.fromString(arbitratorPub).toScVal(),
      Address.fromString(xlmSacId).toScVal(),
      nativeToScVal(2_000_000n, { type: 'i128' }),
      randomBytes32ScVal().scVal,
      randomBytes32ScVal().scVal,
      nativeToScVal(BigInt(shortDeadlineSec), { type: 'u64' }),
    ],
    signer: buyerSigner,
  });

  await runAndVerify('TrustEscrow.fund_escrow (timeout refund path, 0.2 XLM)', {
    contractId: trustEscrowId,
    method: 'fund_escrow',
    args: [agreementRefund.scVal],
    signer: buyerSigner,
  });

  const waitMs = Math.max(0, (shortDeadlineSec + 6) * 1000 - Date.now());
  if (waitMs > 0) {
    console.log(`Waiting ${Math.ceil(waitMs / 1000)}s for Testnet ledger timestamp >= deadline...`);
    await sleep(waitMs);
  }

  await runAndVerify('TrustEscrow.request_refund (post-deadline 0.2 XLM refund)', {
    contractId: trustEscrowId,
    method: 'request_refund',
    args: [agreementRefund.scVal],
    signer: buyerSigner,
  });

  const refundedAgreement = await client.invokeContractRead({
    contractId: trustEscrowId,
    method: 'get_agreement',
    args: [agreementRefund.scVal],
    sourcePublicKey: buyerPub,
  });
  assert.equal(BigInt(refundedAgreement.refunded_amount), 2_000_000n);

  // =========================================================================
  // 4. Independent Contract Event Verification via Soroban RPC
  // =========================================================================
  const [agentEvents, policyEvents, escrowEvents] = await Promise.all([
    client.getContractEvents({ contractId: agentRegistryId, startLedger, limit: 50 }),
    client.getContractEvents({ contractId: policyManagerId, startLedger, limit: 50 }),
    client.getContractEvents({ contractId: trustEscrowId, startLedger, limit: 50 }),
  ]);

  const evidence = {
    protocol: 'ORBIT TRUST',
    phase: 'Phase 2 Live Testnet Verification',
    executedAt: new Date().toISOString(),
    network: 'testnet',
    rpcUrl: client.config.rpcUrl,
    startLedger,
    contracts: {
      agentRegistry: agentRegistryId,
      policyManager: policyManagerId,
      trustEscrow: trustEscrowId,
      xlmSac: xlmSacId,
    },
    participants: {
      buyerOwner: buyerPub,
      providerOwner: providerPub,
      arbitrator: arbitratorPub,
    },
    summary: {
      confirmedTransactions: transactions.length,
      expectedRejectionsVerified: negativeChecks.length,
      indexedEvents: {
        agentRegistry: agentEvents.events.length,
        policyManager: policyEvents.events.length,
        trustEscrow: escrowEvents.events.length,
      },
    },
    transactions,
    negativeChecks,
  };

  writeFileSync(EVIDENCE_PATH, JSON.stringify(evidence, null, 2) + '\n', 'utf8');
  console.log(
    `\n✅ Live Testnet Integration PASSED: ${transactions.length} confirmed txs, ${negativeChecks.length} expected rejections verified, events=(agent:${agentEvents.events.length}, policy:${policyEvents.events.length}, escrow:${escrowEvents.events.length})`
  );
  console.log(`✅ Evidence written to ${EVIDENCE_PATH}`);
}

main().catch((err) => {
  console.error('Live Testnet integration failed:', err);
  process.exit(1);
});
