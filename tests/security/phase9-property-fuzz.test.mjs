import test from 'node:test';
import assert from 'node:assert/strict';
import { Keypair } from '@stellar/stellar-sdk';
import { evaluateSpendingPolicy } from '../../packages/policy-engine/dist/index.js';
import {
  PAYMENT_TRANSITIONS,
  assertValidPaymentTransition,
} from '../../services/payment-gateway/dist/index.js';
import {
  canonicalizeJson,
  createSignedEvidence,
  verifySignedEvidence,
} from '../../packages/crypto/dist/index.js';
import { computeReputationScore } from '../../packages/shared/dist/index.js';
import { buildApp } from '../../apps/api/dist/app.js';

// Deterministic Mulberry32 PRNG (reproducible seed: 0x02B17700)
const SEED = 0x02b17700;
function makeRng(seed = SEED) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('Phase 9 Property Fuzz 1 (250 cases): PolicyEngine financial invariants never violated', () => {
  const rng = makeRng(SEED);
  const statuses = ['ACTIVE', 'PAUSED', 'REVOKED'];
  const assetA = 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC';
  const assetB = 'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA';
  const cpA = 'GCSF26HUKYEZQDJIQPLUTONXUOGCU2QXCTD3VBQPQLIPTAJOJDXLUHG3';
  const cpB = 'GBNBILMMNTXZNT7O2POX3MKQ3QMDZS3K46CA5DN5Y26PHHFBMCRCBTXK';

  for (let i = 0; i < 250; i++) {
    const maxCumulative = BigInt(Math.floor(rng() * 100_000_000) + 1);
    const maxPerTx = BigInt(Math.floor(rng() * Number(maxCumulative)) + 1);
    const spentAmount = BigInt(Math.floor(rng() * Number(maxCumulative)));
    const reservedAmount = BigInt(Math.floor(rng() * Number(maxCumulative - spentAmount + 1n)));
    const amount = BigInt(Math.floor(rng() * 120_000_000) - 5_000_000);
    const status = statuses[Math.floor(rng() * statuses.length)];
    const nowMs = 1_800_000_000_000;
    const expired = rng() < 0.2;

    const policy = {
      policyIdHex: '11'.repeat(32),
      agentIdHex: '22'.repeat(32),
      status,
      allowedAsset: assetA,
      maxPerTx,
      maxCumulative,
      spentAmount,
      reservedAmount,
      allowedCounterparties: [cpA],
      validFromMs: nowMs - 60_000,
      expiresAtMs: expired ? nowMs - 1 : nowMs + 60_000,
    };

    const req = {
      asset: rng() < 0.85 ? assetA : assetB,
      counterparty: rng() < 0.85 ? cpA : cpB,
      amount,
      nowMs,
    };

    const res = evaluateSpendingPolicy(policy, req);
    assert.equal(res.authoritative, false);

    if (res.allowed) {
      assert.equal(status, 'ACTIVE');
      assert.equal(expired, false);
      assert.equal(req.asset, assetA);
      assert.equal(req.counterparty, cpA);
      assert.ok(amount > 0n);
      assert.ok(amount <= maxPerTx);
      assert.ok(spentAmount + reservedAmount + amount <= maxCumulative);
    }
  }
});

test('Phase 9 Property Fuzz 2 (200 cases): Payment state machine rejects all illegal transitions and protects terminal states', () => {
  const rng = makeRng(SEED + 1);
  const allStates = Object.keys(PAYMENT_TRANSITIONS);
  const terminalStates = allStates.filter((s) => PAYMENT_TRANSITIONS[s].length === 0);
  assert.ok(terminalStates.length >= 4);

  for (let i = 0; i < 200; i++) {
    const from = allStates[Math.floor(rng() * allStates.length)];
    const to = allStates[Math.floor(rng() * allStates.length)];
    const allowed = PAYMENT_TRANSITIONS[from].includes(to);
    if (allowed) {
      assert.doesNotThrow(() => assertValidPaymentTransition(from, to));
    } else {
      assert.throws(() => assertValidPaymentTransition(from, to));
    }
  }

  for (const term of terminalStates) {
    for (const target of allStates) {
      assert.throws(() => assertValidPaymentTransition(term, target));
    }
  }
});

test('Phase 9 Property Fuzz 3 (50 cases): Canonical JSON permutation invariance & Ed25519 bit-flip tamper detection', () => {
  const rng = makeRng(SEED + 2);
  const kp = Keypair.random();

  for (let i = 0; i < 50; i++) {
    const entries = [
      ['agreementIdHex', '33'.repeat(32)],
      ['taskId', `fuzz-task-${i}`],
      ['providerAgentIdHex', '44'.repeat(32)],
      ['metric', Math.floor(rng() * 100_000)],
      ['zField', `val-${i}`],
      ['aField', i % 2 === 0],
    ];
    // Shuffle keys randomly
    const shuffled = [...entries].sort(() => rng() - 0.5);
    const objA = Object.fromEntries(entries);
    const objB = Object.fromEntries(shuffled);
    assert.equal(canonicalizeJson(objA), canonicalizeJson(objB));
  }

  const envelope = createSignedEvidence(
    {
      agreementIdHex: '33'.repeat(32),
      taskId: 'fuzz-signed-1',
      providerAgentIdHex: '44'.repeat(32),
      keyVersion: 1,
      payload: {
        taskId: 'fuzz-signed-1',
        agreementIdHex: '33'.repeat(32),
        researchTopic: 'phase9-fuzz',
        providerAgentIdHex: '44'.repeat(32),
        dataSourceType: 'SYNTHETIC_TEST_DATA',
        records: [{ k: 'v', n: 42 }],
        sourceReferences: ['synthetic://phase9'],
        executedAt: '2026-12-17T00:00:00.000Z',
        evidenceSchemaVersion: '1.0.0',
        outputContentHash: 'cc'.repeat(32),
      },
    },
    kp.secret()
  );

  // Flip 1 hex char in signature -> must always fail verification
  const tamperedSig =
    (envelope.signatureHex[0] === 'a' ? 'b' : 'a') + envelope.signatureHex.slice(1);
  const check = verifySignedEvidence(
    { ...envelope, signatureHex: tamperedSig },
    {
      agreementIdHex: '33'.repeat(32),
      taskId: 'fuzz-signed-1',
      providerAgentIdHex: '44'.repeat(32),
      trustedPublicKey: kp.publicKey(),
      expectedKeyCommitmentHex: envelope.keyCommitmentHex,
      expectedKeyVersion: 1,
    }
  );
  assert.equal(check.valid, false);
});

test('Phase 9 Property Fuzz 4 (200 cases): Reputation scoring invariants, bounds, deduplication, and Anti-Sybil safety', () => {
  const rng = makeRng(SEED + 3);
  const agent = 'aa'.repeat(32);
  const cps = ['bb'.repeat(32), 'cc'.repeat(32), 'dd'.repeat(32), agent];
  const sources = [
    'ESCROW_AGREEMENT',
    'PAYMENT_SETTLEMENT',
    'DISPUTE_RESOLUTION',
    'REFUND',
    'VERIFIED_FAILURE',
  ];
  const outcomes = [
    'COMPLETED',
    'SETTLED',
    'DISPUTED',
    'RESOLVED_FOR_BUYER',
    'RESOLVED_FOR_PROVIDER',
    'REFUNDED',
    'FAILED',
  ];

  for (let i = 0; i < 200; i++) {
    const count = Math.floor(rng() * 20);
    const recs = Array.from({ length: count }, (_, j) => ({
      recordIdHex: `${i}_${j}`.padEnd(64, '0').slice(0, 64),
      agentIdHex: agent,
      counterpartyIdHex: cps[Math.floor(rng() * cps.length)],
      sourceType: sources[Math.floor(rng() * sources.length)],
      sourceIdHex: (Math.floor(rng() * 12) + 1).toString(16).padStart(64, '0'),
      outcome: outcomes[Math.floor(rng() * outcomes.length)],
      evidenceHashHex: 'ee'.repeat(32),
      amountStroops: BigInt(Math.floor(rng() * 20_000_000) - 500_000),
      issuerAddress: 'GAVNAPBC4KWCUJNINBTD7XGR5XXJYF7Q44X7MPWF3BJVK2KNPZVZIOGD',
      ledgerSequence: 6280000 + j,
      verificationStatus: rng() < 0.85 ? 'CONFIRMED' : 'PENDING',
      supersededByRecordId: rng() < 0.1 ? 'ff'.repeat(32) : null,
    }));

    const score = computeReputationScore(agent, recs, {
      reciprocalEdgeCount: Math.floor(rng() * 5),
    });
    assert.equal(score.authoritative, false);
    assert.ok(Number.isInteger(score.compositeScoreBps));
    assert.ok(score.compositeScoreBps >= 0 && score.compositeScoreBps <= 10000);
    assert.ok(score.rawScoreBps >= 0 && score.rawScoreBps <= 10000);
    assert.notEqual(score.antiSybilClassification, 'VERIFIED_VIOLATION');
  }
});

test('Phase 9 Remediation Regression (FIND-001): PATCH /api/v1/policies/:id rejects maxPerTx > maxCumulative', async (t) => {
  if (!process.env.DATABASE_URL) {
    t.skip('DATABASE_URL not set');
    return;
  }
  const built = await buildApp({ databaseUrl: process.env.DATABASE_URL });
  try {
    const email = `phase9-remed-${Date.now()}@orbit-trust.io`;
    const reg = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: { email, displayName: 'Phase9 Auditor', password: 'StrongPassword#2026' },
    });
    assert.equal(reg.statusCode, 201);
    const token = reg.json().data.accessToken;

    const ag = await built.app.inject({
      method: 'POST',
      url: '/api/v1/agents',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        agentIdHex: `${Date.now().toString(16)}`.padStart(64, '9'),
        ownerPublicKey: 'GBNBILMMNTXZNT7O2POX3MKQ3QMDZS3K46CA5DN5Y26PHHFBMCRCBTXK',
        keyCommitmentHex: '88'.repeat(32),
        metadataUri: 'https://orbit-trust.io/phase9-audit.json',
        metadataHashHex: '77'.repeat(32),
      },
    });
    assert.equal(ag.statusCode, 201);
    const agentUuid = ag.json().data.agent.id;

    const pol = await built.app.inject({
      method: 'POST',
      url: `/api/v1/agents/${agentUuid}/policies`,
      headers: { authorization: `Bearer ${token}` },
      payload: {
        policyIdHex: `${Date.now().toString(16)}`.padStart(64, '5'),
        allowedAsset: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
        maxPerTx: '1000000',
        maxCumulative: '5000000',
        allowedCounterparties: [],
        validFrom: new Date(Date.now() - 60_000).toISOString(),
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      },
    });
    assert.equal(pol.statusCode, 201);
    const policyUuid = pol.json().data.id;

    // Attempt invalid PATCH where maxPerTx > maxCumulative -> must return 400 INVALID_LIMITS
    const badPatch = await built.app.inject({
      method: 'PATCH',
      url: `/api/v1/policies/${policyUuid}`,
      headers: { authorization: `Bearer ${token}` },
      payload: {
        maxPerTx: '9000000',
        maxCumulative: '5000000',
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      },
    });
    assert.equal(badPatch.statusCode, 400);
    assert.equal(badPatch.json().error.code, 'INVALID_LIMITS');
  } finally {
    await built.app.close();
  }
});
