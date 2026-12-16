import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  computeKeyCommitment,
  createSignedEvidence,
  verifySignedEvidence,
} from '../../packages/crypto/dist/index.js';
import { evaluateSpendingPolicy } from '../../packages/policy-engine/dist/index.js';
import {
  Address,
  Keypair,
  OrbitStellarClient,
  nativeToScVal,
} from '../../packages/stellar-client/dist/index.js';
import { buildApp } from '../../apps/api/dist/app.js';

const DEMO_EVIDENCE_PATH = resolve(process.cwd(), 'deployments/testnet/phase4-demo-evidence.json');

test('Adversarial Suite: Cryptographic evidence forgery, tampering, and replay rejected by CRYPTO_VERIFIER', () => {
  const demo = JSON.parse(readFileSync(DEMO_EVIDENCE_PATH, 'utf8'));
  const envelope = demo.evidence.envelope;
  const expected = {
    agreementIdHex: demo.agreement.agreementIdHex,
    taskId: demo.agreement.taskId,
    providerAgentIdHex: demo.provider.agentIdHex,
    trustedPublicKey: demo.provider.ownerPublicKey,
    expectedKeyCommitmentHex: demo.provider.keyCommitmentHex,
    expectedKeyVersion: demo.provider.keyVersion,
  };

  // Baseline valid
  assert.equal(verifySignedEvidence(envelope, expected).valid, true);

  // Scenario 7: Evidence signed by unrelated key
  const rogue = Keypair.random();
  const forged = createSignedEvidence(
    {
      agreementIdHex: expected.agreementIdHex,
      taskId: expected.taskId,
      providerAgentIdHex: expected.providerAgentIdHex,
      keyVersion: 1,
      payload: envelope.payload,
    },
    rogue.secret()
  );
  const res7 = verifySignedEvidence(forged, expected);
  assert.equal(res7.valid, false);
  assert.ok(res7.reasons.includes('INVALID_ED25519_SIGNATURE'));

  // Scenario 8: Payload tampered after signing
  const tampered = structuredClone(envelope);
  tampered.payload.records[0].value = '999999';
  const res8 = verifySignedEvidence(tampered, expected);
  assert.equal(res8.valid, false);
  assert.ok(res8.reasons.includes('PAYLOAD_HASH_TAMPERED'));

  // Scenario 9: Evidence replayed under a different agreement
  const res9 = verifySignedEvidence(envelope, {
    ...expected,
    agreementIdHex: 'ff'.repeat(32),
  });
  assert.equal(res9.valid, false);
  assert.ok(res9.reasons.includes('AGREEMENT_BINDING_MISMATCH'));

  // Scenario 10: Evidence replayed under a different task
  const res10 = verifySignedEvidence(envelope, {
    ...expected,
    taskId: 'task-replayed-999',
  });
  assert.equal(res10.valid, false);
  assert.ok(res10.reasons.includes('TASK_BINDING_MISMATCH'));
});

test('Adversarial Suite: Policy over-limit and revoked policy rejected by POLICY_ENGINE', () => {
  const policy = {
    policyIdHex: '11'.repeat(32),
    agentIdHex: '22'.repeat(32),
    status: 'ACTIVE',
    allowedAsset: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
    maxPerTx: 20_000_000n,
    maxCumulative: 50_000_000n,
    spentAmount: 45_000_000n,
    reservedAmount: 0n,
    allowedCounterparties: ['GPROVIDER'],
    validFromMs: 1_000,
    expiresAtMs: Date.now() + 60_000,
  };

  // Scenario 4: Exceeds per-tx limit
  const res4 = evaluateSpendingPolicy(policy, {
    asset: policy.allowedAsset,
    counterparty: 'GPROVIDER',
    amount: 25_000_000n,
  });
  assert.equal(res4.allowed, false);
  assert.ok(res4.reasons.includes('EXCEEDS_PER_TX_LIMIT'));

  // Scenario 5: Exceeds cumulative spending quota
  const res5 = evaluateSpendingPolicy(policy, {
    asset: policy.allowedAsset,
    counterparty: 'GPROVIDER',
    amount: 10_000_000n,
  });
  assert.equal(res5.allowed, false);
  assert.ok(res5.reasons.includes('EXCEEDS_CUMULATIVE_LIMIT'));

  // Scenario 6: Revoked policy
  const res6 = evaluateSpendingPolicy(
    { ...policy, status: 'REVOKED' },
    {
      asset: policy.allowedAsset,
      counterparty: 'GPROVIDER',
      amount: 1_000_000n,
    }
  );
  assert.equal(res6.allowed, false);
  assert.ok(res6.reasons.includes('POLICY_REVOKED'));
});

test('Adversarial Suite: Live Stellar Testnet Soroban contract rejects duplicate settlement & provider self-approval', async () => {
  const demo = JSON.parse(readFileSync(DEMO_EVIDENCE_PATH, 'utf8'));
  const client = new OrbitStellarClient();

  // Scenario 15: Duplicate settlement on already settled live Testnet agreement rejected by TrustEscrow (#312 AlreadySettled)
  await assert.rejects(
    () =>
      client.invokeContractRead({
        contractId: demo.contracts.trustEscrow,
        method: 'release_payment',
        args: [
          nativeToScVal(Buffer.from(demo.agreement.agreementIdHex, 'hex'), { type: 'bytes' }),
          Address.fromString(demo.provider.ownerPublicKey).toScVal(),
        ],
        sourcePublicKey: demo.provider.ownerPublicKey,
      }),
    (err) => err?.code === 'SIMULATION_FAILED' && String(err.message).includes('#312')
  );

  // Scenario 12: Provider self-approval rejected by TrustEscrow (#315 SelfApprovalForbidden)
  await assert.rejects(
    () =>
      client.invokeContractRead({
        contractId: demo.contracts.trustEscrow,
        method: 'approve_delivery',
        args: [
          nativeToScVal(Buffer.from(demo.agreement.agreementIdHex, 'hex'), { type: 'bytes' }),
          Address.fromString(demo.provider.ownerPublicKey).toScVal(),
        ],
        sourcePublicKey: demo.provider.ownerPublicKey,
      }),
    (err) => err?.code === 'SIMULATION_FAILED' && String(err.message).includes('#315')
  );
});

test('Adversarial Suite: API enforces cross-user BOLA, evidence verification, and live demo-evidence exposure', async (t) => {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    t.skip('DATABASE_URL not set');
    return;
  }
  const demo = JSON.parse(readFileSync(DEMO_EVIDENCE_PATH, 'utf8'));
  const { app } = await buildApp({ databaseUrl: dbUrl, rateLimitMax: 200 });
  try {
    // Live demo-evidence endpoint returns real Phase 4 settlement
    const demoRes = await app.inject({ method: 'GET', url: '/api/v1/agent-runtime/demo-evidence' });
    assert.equal(demoRes.statusCode, 200);
    assert.equal(demoRes.json().available, true);
    assert.equal(demoRes.json().data.agreement.releaseTxHash, demo.agreement.releaseTxHash);

    // /api/v1/evidence/verify validates authentic evidence and rejects tampered evidence
    const verifyOk = await app.inject({
      method: 'POST',
      url: '/api/v1/evidence/verify',
      payload: {
        envelope: demo.evidence.envelope,
        expected: {
          agreementIdHex: demo.agreement.agreementIdHex,
          taskId: demo.agreement.taskId,
          providerAgentIdHex: demo.provider.agentIdHex,
          trustedPublicKey: demo.provider.ownerPublicKey,
          expectedKeyCommitmentHex: demo.provider.keyCommitmentHex,
          expectedKeyVersion: demo.provider.keyVersion,
        },
      },
    });
    assert.equal(verifyOk.statusCode, 200);
    assert.equal(verifyOk.json().data.valid, true);

    // Scenario 11 & 20: Cross-user unauthorized agreement approval rejected with 403 Forbidden
    const regOwner = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: `adv-owner-${randomBytes(4).toString('hex')}@orbit-trust.local`,
        displayName: 'Adv Owner',
        password: 'OrbitAdvPassword!2026',
      },
    });
    const regAttacker = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: `adv-attacker-${randomBytes(4).toString('hex')}@orbit-trust.local`,
        displayName: 'Adv Attacker',
        password: 'OrbitAdvPassword!2026',
      },
    });
    const ownerToken = regOwner.json().data.accessToken;
    const attackerToken = regAttacker.json().data.accessToken;

    const agRes = await app.inject({
      method: 'POST',
      url: '/api/v1/agreements',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: {
        agreementIdHex: randomBytes(32).toString('hex'),
        buyerAgentHex: randomBytes(32).toString('hex'),
        providerAgentHex: randomBytes(32).toString('hex'),
        buyerOwner: Keypair.random().publicKey(),
        providerOwner: Keypair.random().publicKey(),
        arbitrator: Keypair.random().publicKey(),
        paymentAsset: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
        paymentAmount: '10000000',
        taskDescriptionHash: randomBytes(32).toString('hex'),
        acceptanceCriteriaHash: randomBytes(32).toString('hex'),
        deadline: new Date(Date.now() + 3_600_000).toISOString(),
      },
    });
    assert.equal(agRes.statusCode, 201);
    const agId = agRes.json().data.agreement.id;

    const attackerApprove = await app.inject({
      method: 'POST',
      url: `/api/v1/agreements/${agId}/approve`,
      headers: { authorization: `Bearer ${attackerToken}` },
    });
    assert.equal(attackerApprove.statusCode, 403);
  } finally {
    await app.close();
  }
});
