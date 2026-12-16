import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { buildApp } from '../apps/api/dist/app.js';
import {
  OrbitStellarX402Client,
  XLM_TESTNET_SAC,
  decodeBase64Json,
} from '../services/payment-gateway/dist/index.js';

function stellarKey(cmd, name) {
  return execFileSync('stellar', ['keys', cmd, name], { encoding: 'utf8' }).trim();
}

async function main() {
  const startedAt = new Date().toISOString();
  const totalStart = Date.now();

  const deployerSecret = stellarKey('show', 'orbit-deployer');
  const deployerPublic = stellarKey('address', 'orbit-deployer');
  const buyerSecret = stellarKey('show', 'orbit-buyer');
  const buyerPublic = stellarKey('address', 'orbit-buyer');
  const providerPublic = stellarKey('address', 'orbit-provider');

  const amountStroops = '5000000'; // 0.5 XLM
  const topic = 'stellar-x402-p30';
  const resourcePath = `/api/v1/paid/research-package/${topic}`;

  console.log('Starting ORBIT TRUST Phase 6 Live Testnet x402 V2 Demonstration...');
  console.log(`Facilitator (fee sponsor): ${deployerPublic}`);
  console.log(`Buyer (ResearchBot):       ${buyerPublic}`);
  console.log(`Provider (DataAgent):      ${providerPublic}`);
  console.log(`Asset (Testnet XLM SAC):   ${XLM_TESTNET_SAC}`);
  console.log(`Amount:                    ${amountStroops} stroops (0.5 XLM)`);

  const built = await buildApp({
    port: 0,
    host: '127.0.0.1',
    payment: {
      facilitatorSecretKey: deployerSecret,
      payToPublicKey: providerPublic,
      paymentAssetContractId: XLM_TESTNET_SAC,
      paymentAssetSymbol: 'XLM',
      paymentAmountAtomic: amountStroops,
      maxTimeoutSeconds: 120,
    },
  });

  const address = await built.app.listen({ port: 0, host: '127.0.0.1' });
  try {
    // 1. Check /supported and MPP /capabilities
    const supportedRes = await fetch(`${address}/api/v1/x402/supported`).then((r) => r.json());
    assert.equal(supportedRes.ok, true);
    assert.equal(supportedRes.facilitatorConfigured, true);

    const mppRes = await fetch(`${address}/api/v1/mpp/capabilities`).then((r) => r.json());
    assert.equal(mppRes.ok, true);
    assert.equal(mppRes.data.stellarMethodSupported, false);

    // 2. Request paid resource without payment -> expect HTTP 402 + PAYMENT-REQUIRED
    const unpaidRes = await fetch(`${address}${resourcePath}`);
    assert.equal(unpaidRes.status, 402, `Expected 402, got ${unpaidRes.status}`);
    const paymentRequiredHeader = unpaidRes.headers.get('payment-required');
    assert.ok(paymentRequiredHeader, 'Missing PAYMENT-REQUIRED header on 402 response');
    const unpaidBody = await unpaidRes.json();
    assert.equal(unpaidBody.ok, false);
    assert.equal(unpaidBody.resource, undefined, 'Paid resource must not leak on 402');

    // 3. ResearchBot evaluates spending policy & signs Soroban auth entry via @x402/stellar@2.34.0
    const buyerClient = new OrbitStellarX402Client(buyerSecret);
    const nowMs = Date.now();
    const buyerPolicy = {
      policyIdHex: '66'.repeat(32),
      agentIdHex: '11'.repeat(32),
      status: 'ACTIVE',
      allowedAsset: XLM_TESTNET_SAC,
      maxPerTx: 20_000_000n, // 2 XLM
      maxCumulative: 50_000_000n, // 5 XLM
      spentAmount: 0n,
      reservedAmount: 0n,
      allowedCounterparties: [providerPublic],
      validFromMs: nowMs - 60_000,
      expiresAtMs: nowMs + 86_400_000,
    };

    const paymentRequired = decodeBase64Json(paymentRequiredHeader);
    const tSignStart = Date.now();
    const { headerValue: paymentSignatureHeader, selected: selectedRequirement } =
      await buyerClient.createSignedPaymentHeader(paymentRequired, buyerPolicy);
    const signMs = Date.now() - tSignStart;

    console.log(`Signed Soroban auth entry in ${signMs}ms. Submitting paid request...`);

    // 4. Retry paid resource with PAYMENT-SIGNATURE -> expect HTTP 200 + PAYMENT-RESPONSE + real Testnet tx
    const paidRes = await fetch(`${address}${resourcePath}`, {
      headers: {
        'PAYMENT-SIGNATURE': paymentSignatureHeader,
      },
    });
    const paidBody = await paidRes.json();
    if (paidRes.status !== 200) {
      throw new Error(`Expected 200 after payment, got ${paidRes.status}: ${JSON.stringify(paidBody)}`);
    }
    const paymentResponseHeader = paidRes.headers.get('payment-response');
    assert.ok(paymentResponseHeader, 'Missing PAYMENT-RESPONSE header on 200 response');
    const decodedPaymentResponse = decodeBase64Json(paymentResponseHeader);
    assert.equal(decodedPaymentResponse.success, true);
    assert.equal(decodedPaymentResponse.network, 'stellar:testnet');
    assert.ok(/^[0-9a-f]{64}$/i.test(decodedPaymentResponse.transaction), 'Invalid Stellar tx hash');

    const { resource, receipt, timings } = paidBody.data;
    assert.equal(receipt.settlementStatus, 'CONFIRMED');
    assert.equal(receipt.verificationMethod, 'stellar-rpc');
    assert.equal(receipt.amount, amountStroops);
    assert.equal(receipt.payerAddress, buyerPublic);
    assert.equal(receipt.payeeAddress, providerPublic);
    assert.ok(receipt.ledger > 0, 'Expected positive Stellar Testnet ledger');

    console.log(`Settled on Stellar Testnet!`);
    console.log(`  Receipt ID: ${receipt.receiptId}`);
    console.log(`  Tx Hash:    ${receipt.transactionHash}`);
    console.log(`  Ledger:     ${receipt.ledger}`);
    console.log(`  Explorer:   ${receipt.explorerUrl}`);

    // 5. Verify receipt persistence in PostgreSQL via REST API
    const persistedRes = await fetch(`${address}/api/v1/payments/receipts/${receipt.receiptId}`);
    assert.equal(persistedRes.status, 200);
    const persistedBody = await persistedRes.json();
    assert.equal(persistedBody.ok, true);
    assert.equal(persistedBody.data.transaction_hash, receipt.transactionHash);

    // 6. Replay attack verification: resubmit exact same PAYMENT-SIGNATURE -> must reject with HTTP 409
    const replayRes = await fetch(`${address}${resourcePath}`, {
      headers: {
        'PAYMENT-SIGNATURE': paymentSignatureHeader,
      },
    });
    const replayBody = await replayRes.json();
    assert.equal(replayRes.status, 409, `Expected 409 on replay, got ${replayRes.status}`);
    assert.equal(replayBody.error?.code, 'PAYMENT_REPLAY_DETECTED');
    console.log(`Replay protection verified: HTTP ${replayRes.status} (${replayBody.error.code})`);

    const totalMs = Date.now() - totalStart;
    const evidence = {
      phase: 6,
      protocol: 'x402',
      protocolVersion: 2,
      sdk: '@x402/stellar@2.34.0',
      network: 'stellar:testnet',
      executedAt: startedAt,
      resource: resourcePath,
      actors: {
        facilitatorPublicKey: deployerPublic,
        buyerPublicKey: buyerPublic,
        providerPublicKey: providerPublic,
      },
      policyEvaluated: {
        allowedAsset: XLM_TESTNET_SAC,
        maxPerTxStroops: buyerPolicy.maxPerTx.toString(),
        maxCumulativeStroops: buyerPolicy.maxCumulative.toString(),
        requestedStroops: selectedRequirement.amount,
        allowed: true,
      },
      unpaidChallenge: {
        httpStatus: 402,
        header: 'PAYMENT-REQUIRED',
        scheme: selectedRequirement.scheme,
        network: selectedRequirement.network,
        asset: selectedRequirement.asset,
        amount: selectedRequirement.amount,
        payTo: selectedRequirement.payTo,
      },
      settlement: {
        httpStatus: 200,
        header: 'PAYMENT-RESPONSE',
        paymentResponse: decodedPaymentResponse,
      },
      receipt,
      deliveredResource: resource,
      replayProtection: {
        rejected: true,
        status: replayRes.status,
        errorCode: replayBody.error.code,
      },
      mppStatus: mppRes.data,
      timings: {
        signMs,
        verifyMs: timings.verifyMs,
        settleMs: timings.settleMs,
        confirmAndPersistMs: timings.confirmAndPersistMs,
        totalEndToEndMs: totalMs,
      },
    };

    const outDir = resolve(process.cwd(), 'deployments/testnet');
    mkdirSync(outDir, { recursive: true });
    const outPath = resolve(outDir, 'phase6-payment-evidence.json');
    writeFileSync(outPath, `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
    console.log(`Saved verifiable Phase 6 Testnet evidence to ${outPath}`);
  } finally {
    await built.app.close();
  }
}

main().catch((err) => {
  console.error('Phase 6 live x402 E2E demo failed:', err);
  process.exit(1);
});
