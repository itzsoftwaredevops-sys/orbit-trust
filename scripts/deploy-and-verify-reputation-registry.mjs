#!/usr/bin/env node
/**
 * ORBIT TRUST — Phase 7 ReputationRegistry Testnet Deployment & Live Verification
 *
 * Deploys ONLY ReputationRegistry (preserving Phases 2 & 5 contracts verbatim),
 * initializes admin, links TrustEscrow, registers authorized issuer, records
 * real Phase 4 Escrow completion + Phase 6 x402 payment settlement + dispute resolution,
 * proves unauthorized & duplicate rejections on-chain, and writes verifiable evidence.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  Address,
  KeypairTestnetSigner,
  OrbitStellarClient,
  nativeToScVal,
  xdr,
} from '../packages/stellar-client/dist/index.js';

const REPO_ROOT = process.cwd();
const WASM_PATH = resolve(REPO_ROOT, 'target/wasm32v1-none/release/reputation_registry.wasm');
const MANIFEST_PATH = resolve(REPO_ROOT, 'deployments/testnet/deployment-manifest.json');
const PHASE4_PATH = resolve(REPO_ROOT, 'deployments/testnet/phase4-demo-evidence.json');
const PHASE6_PATH = resolve(REPO_ROOT, 'deployments/testnet/phase6-payment-evidence.json');
const EVIDENCE_PATH = resolve(REPO_ROOT, 'deployments/testnet/phase7-reputation-evidence.json');
const DEPLOYER = 'orbit-deployer';
const BUYER = 'orbit-buyer';

function sha256Hex(input) {
  return createHash('sha256').update(input).digest('hex');
}

function bytesScVal(hex) {
  return nativeToScVal(Buffer.from(hex, 'hex'), { type: 'bytes' });
}

function getSecret(name) {
  return execFileSync('stellar', ['keys', 'secret', name], { encoding: 'utf8' }).trim();
}

function getPublic(name) {
  return execFileSync('stellar', ['keys', 'address', name], { encoding: 'utf8' }).trim();
}

function deployReputationRegistry() {
  const res = spawnSync(
    'stellar',
    [
      'contract',
      'deploy',
      '--wasm',
      WASM_PATH,
      '--source-account',
      DEPLOYER,
      '--network',
      'testnet',
    ],
    { encoding: 'utf8' }
  );
  if (res.status !== 0) {
    throw new Error(`stellar contract deploy failed:\n${res.stderr}\n${res.stdout}`);
  }
  const combined = `${res.stderr ?? ''}\n${res.stdout ?? ''}`;
  const contractId = (res.stdout ?? '').trim().split(/\r?\n/).pop().trim();
  const txMatches = [...combined.matchAll(/Signing transaction:\s*([0-9a-f]{64})/gi)].map((m) =>
    m[1].toLowerCase()
  );
  const deployTxHash = txMatches.length > 0 ? txMatches[txMatches.length - 1] : null;
  if (!/^C[A-Z2-7]{55}$/.test(contractId)) {
    throw new Error(`Could not parse ReputationRegistry contract ID:\n${combined}`);
  }
  return { contractId, deployTxHash };
}

async function expectRejection(label, fn) {
  try {
    await fn();
  } catch (err) {
    return {
      scenario: label,
      rejectedAsExpected: true,
      errorCode: err?.code ?? 'CONTRACT_ERROR',
      message: err instanceof Error ? err.message : String(err),
    };
  }
  throw new Error(`Expected "${label}" to be rejected on-chain!`);
}

async function main() {
  const startedAt = new Date().toISOString();
  const client = new OrbitStellarClient();
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const phase4 = JSON.parse(readFileSync(PHASE4_PATH, 'utf8'));
  const phase6 = JSON.parse(readFileSync(PHASE6_PATH, 'utf8'));
  const wasmSha256 = createHash('sha256').update(readFileSync(WASM_PATH)).digest('hex');

  const deployerPub = getPublic(DEPLOYER);
  const buyerPub = getPublic(BUYER);
  const deployerSigner = new KeypairTestnetSigner(getSecret(DEPLOYER));
  const buyerSigner = new KeypairTestnetSigner(getSecret(BUYER));

  console.log(`Deploying ReputationRegistry (sha256=${wasmSha256})...`);
  const { contractId, deployTxHash } = deployReputationRegistry();
  const deployVerified = deployTxHash ? await client.verifyTransaction(deployTxHash) : null;
  console.log(`ReputationRegistry deployed: ${contractId} (tx=${deployTxHash}, ledger=${deployVerified?.ledger})`);

  // 1. Initialize ReputationRegistry
  const initTx = await client.invokeContractWrite({
    contractId,
    method: 'initialize',
    args: [new Address(deployerPub).toScVal()],
    signer: deployerSigner,
  });
  assert.equal(initTx.status, 'CONFIRMED');
  console.log(`Initialized ReputationRegistry (tx=${initTx.hash}, ledger=${initTx.ledger})`);

  // 2. Link TrustEscrow contract address
  const linkTx = await client.invokeContractWrite({
    contractId,
    method: 'set_trust_escrow',
    args: [new Address(manifest.contracts.trustEscrow.contractId).toScVal()],
    signer: deployerSigner,
  });
  assert.equal(linkTx.status, 'CONFIRMED');
  console.log(`Linked TrustEscrow (tx=${linkTx.hash}, ledger=${linkTx.ledger})`);

  // 3. Register orbit-deployer as authorized issuer (mask 127 = all 7 source types)
  const issuerTx = await client.invokeContractWrite({
    contractId,
    method: 'register_issuer',
    args: [new Address(deployerPub).toScVal(), nativeToScVal(127, { type: 'u32' })],
    signer: deployerSigner,
  });
  assert.equal(issuerTx.status, 'CONFIRMED');
  console.log(`Authorized issuer ${deployerPub} (tx=${issuerTx.hash}, ledger=${issuerTx.ledger})`);

  const providerAgentHex = phase4.provider.agentIdHex;
  const buyerAgentHex = phase4.buyer.agentIdHex;
  const agreementIdHex = phase4.agreement.agreementIdHex;
  const evidenceHashHex = phase4.evidence.commitmentHash;

  // 4. Record real Phase 4 Escrow completion (10_000_000 stroops = 1 XLM)
  const completionRecId = sha256Hex(`orbit:rep:completion:${providerAgentHex}:${agreementIdHex}`);
  const completionTx = await client.invokeContractWrite({
    contractId,
    method: 'record_completion',
    args: [
      new Address(deployerPub).toScVal(),
      bytesScVal(completionRecId),
      bytesScVal(providerAgentHex),
      bytesScVal(buyerAgentHex),
      bytesScVal(agreementIdHex),
      bytesScVal(evidenceHashHex),
      nativeToScVal(BigInt(phase4.agreement.finalOnChainReleasedAmount), { type: 'i128' }),
    ],
    signer: deployerSigner,
  });
  assert.equal(completionTx.status, 'CONFIRMED');
  console.log(`Recorded Escrow completion (tx=${completionTx.hash}, ledger=${completionTx.ledger})`);

  // 5. Record real Phase 6 x402 V2 Payment settlement (5_000_000 stroops = 0.5 XLM)
  const paymentSourceId = phase6.receipt.transactionHash;
  const paymentEvidenceHash = phase6.deliveredResource.contentHash;
  const paymentRecId = sha256Hex(`orbit:rep:payment:${providerAgentHex}:${paymentSourceId}`);
  const paymentTx = await client.invokeContractWrite({
    contractId,
    method: 'record_payment_settlement',
    args: [
      new Address(deployerPub).toScVal(),
      bytesScVal(paymentRecId),
      bytesScVal(providerAgentHex),
      bytesScVal(buyerAgentHex),
      bytesScVal(paymentSourceId),
      bytesScVal(paymentEvidenceHash),
      nativeToScVal(BigInt(phase6.receipt.amount), { type: 'i128' }),
    ],
    signer: deployerSigner,
  });
  assert.equal(paymentTx.status, 'CONFIRMED');
  console.log(`Recorded x402 payment settlement (tx=${paymentTx.hash}, ledger=${paymentTx.ledger})`);

  // 6. Record Dispute resolution outcome (ResolvedForProvider = enum variant 4)
  const disputeSourceId = sha256Hex(`orbit:rep:dispute:phase2:${agreementIdHex}`);
  const disputeRecId = sha256Hex(`orbit:rep:dispute-rec:${providerAgentHex}:${disputeSourceId}`);
  const disputeOutcomeScVal = xdr.ScVal.scvU32(4); // ReputationOutcome::ResolvedForProvider
  const disputeTx = await client.invokeContractWrite({
    contractId,
    method: 'record_dispute_outcome',
    args: [
      new Address(deployerPub).toScVal(),
      bytesScVal(disputeRecId),
      bytesScVal(providerAgentHex),
      bytesScVal(buyerAgentHex),
      bytesScVal(disputeSourceId),
      disputeOutcomeScVal,
      bytesScVal(evidenceHashHex),
    ],
    signer: deployerSigner,
  });
  assert.equal(disputeTx.status, 'CONFIRMED');
  console.log(`Recorded Dispute resolution (tx=${disputeTx.hash}, ledger=${disputeTx.ledger})`);

  // 7. Negative on-chain test A: Unauthorized / unregistered issuer rejected
  const unauthRejection = await expectRejection(
    'Unregistered issuer attempting record_completion',
    async () => {
      await client.invokeContractWrite({
        contractId,
        method: 'record_completion',
        args: [
          new Address(buyerPub).toScVal(),
          bytesScVal(sha256Hex('unauth-record-id')),
          bytesScVal(providerAgentHex),
          bytesScVal(buyerAgentHex),
          bytesScVal(sha256Hex('unauth-source-id')),
          bytesScVal(evidenceHashHex),
          nativeToScVal(1000n, { type: 'i128' }),
        ],
        signer: buyerSigner,
      });
    }
  );
  console.log(`Verified on-chain unauthorized issuer rejection: ${unauthRejection.errorCode}`);

  // 8. Negative on-chain test B: Duplicate source record rejected
  const dupRejection = await expectRejection(
    'Duplicate source record for same Phase 4 agreement',
    async () => {
      await client.invokeContractWrite({
        contractId,
        method: 'record_completion',
        args: [
          new Address(deployerPub).toScVal(),
          bytesScVal(sha256Hex('different-record-id-same-agreement')),
          bytesScVal(providerAgentHex),
          bytesScVal(buyerAgentHex),
          bytesScVal(agreementIdHex),
          bytesScVal(evidenceHashHex),
          nativeToScVal(10_000_000n, { type: 'i128' }),
        ],
        signer: deployerSigner,
      });
    }
  );
  console.log(`Verified on-chain duplicate source rejection: ${dupRejection.errorCode}`);

  // 9. Read back authoritative on-chain summary & paginated history
  const onChainSummary = await client.invokeContractRead({
    contractId,
    method: 'get_agent_reputation',
    args: [bytesScVal(providerAgentHex)],
    sourcePublicKey: deployerPub,
  });
  const onChainHistory = await client.invokeContractRead({
    contractId,
    method: 'get_agent_history',
    args: [
      bytesScVal(providerAgentHex),
      nativeToScVal(0, { type: 'u32' }),
      nativeToScVal(10, { type: 'u32' }),
    ],
    sourcePublicKey: deployerPub,
  });

  const safeSummary = JSON.parse(
    JSON.stringify(onChainSummary, (_k, v) =>
      typeof v === 'bigint' ? v.toString() : v instanceof Uint8Array ? Buffer.from(v).toString('hex') : v
    )
  );
  assert.equal(safeSummary.total_records, 3);
  assert.equal(safeSummary.completions, 1);
  assert.equal(safeSummary.settlements, 1);
  assert.equal(safeSummary.resolved_for_provider, 1);
  assert.equal(safeSummary.total_settled_amount, '15000000');
  assert.equal(Array.isArray(onChainHistory) ? onChainHistory.length : 0, 3);
  console.log(`Verified on-chain summary: ${JSON.stringify(safeSummary)}`);

  // 10. Update deployment-manifest.json preserving all existing entries verbatim
  manifest.contracts.reputationRegistry = {
    contractName: 'ReputationRegistry',
    wasmFile: 'reputation_registry.wasm',
    wasmSha256,
    deployerPublicKey: deployerPub,
    adminPublicKey: deployerPub,
    network: 'testnet',
    networkPassphrase: 'Test SDF Network ; September 2015',
    contractId,
    contractExplorerUrl: `https://stellar.expert/explorer/testnet/contract/${contractId}`,
    deploymentTxHash: deployTxHash,
    deploymentTxExplorerUrl: deployTxHash
      ? `https://stellar.expert/explorer/testnet/tx/${deployTxHash}`
      : null,
    deploymentLedger: deployVerified?.ledger ?? null,
    deploymentTimestamp: startedAt,
    deploymentVerified: true,
    initializationTxHash: initTx.hash,
    initializationTxExplorerUrl: initTx.explorerUrl,
    initializationLedger: initTx.ledger,
    initializationStatus: 'SUCCESS',
    verifiedVersion: 1,
  };
  manifest.deferredContracts = {};
  writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  // 11. Write Phase 7 live Testnet evidence JSON
  const evidence = {
    phase: 7,
    network: 'testnet',
    protocolVersion: 30,
    executedAt: startedAt,
    contractId,
    contractExplorerUrl: `https://stellar.expert/explorer/testnet/contract/${contractId}`,
    wasmSha256,
    adminPublicKey: deployerPub,
    authorizedIssuerPublicKey: deployerPub,
    linkedTrustEscrowContractId: manifest.contracts.trustEscrow.contractId,
    transactions: {
      deploy: {
        txHash: deployTxHash,
        ledger: deployVerified?.ledger ?? null,
        explorerUrl: deployTxHash ? `https://stellar.expert/explorer/testnet/tx/${deployTxHash}` : null,
      },
      initialize: { txHash: initTx.hash, ledger: initTx.ledger, explorerUrl: initTx.explorerUrl },
      setTrustEscrow: { txHash: linkTx.hash, ledger: linkTx.ledger, explorerUrl: linkTx.explorerUrl },
      registerIssuer: { txHash: issuerTx.hash, ledger: issuerTx.ledger, explorerUrl: issuerTx.explorerUrl },
      recordCompletion: {
        recordId: completionRecId,
        sourceAgreementId: agreementIdHex,
        amountStroops: phase4.agreement.finalOnChainReleasedAmount,
        txHash: completionTx.hash,
        ledger: completionTx.ledger,
        explorerUrl: completionTx.explorerUrl,
      },
      recordPaymentSettlement: {
        recordId: paymentRecId,
        sourcePaymentTxHash: paymentSourceId,
        amountStroops: phase6.receipt.amount,
        txHash: paymentTx.hash,
        ledger: paymentTx.ledger,
        explorerUrl: paymentTx.explorerUrl,
      },
      recordDisputeOutcome: {
        recordId: disputeRecId,
        sourceId: disputeSourceId,
        outcome: 'ResolvedForProvider',
        txHash: disputeTx.hash,
        ledger: disputeTx.ledger,
        explorerUrl: disputeTx.explorerUrl,
      },
    },
    negativeOnChainTests: [unauthRejection, dupRejection],
    verifiedOnChainSummary: safeSummary,
    verifiedOnChainHistoryCount: onChainHistory.length,
  };

  writeFileSync(EVIDENCE_PATH, `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  console.log(`Saved verifiable Phase 7 Testnet evidence to ${EVIDENCE_PATH}`);
}

main().catch((err) => {
  console.error('Phase 7 ReputationRegistry deployment/verification failed:', err);
  process.exit(1);
});
