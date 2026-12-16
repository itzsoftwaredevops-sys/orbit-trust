import test from 'node:test';
import assert from 'node:assert/strict';
import { computeReputationScore, REPUTATION_SCORE_VERSION } from '../../packages/shared/dist/index.js';
import { KNOWN_CONTRACT_EVENTS } from '../../services/event-indexer/dist/index.js';
import { buildApp } from '../../apps/api/dist/app.js';

const AGENT = '11'.repeat(32);
const CP1 = '22'.repeat(32);
const CP2 = '33'.repeat(32);
const CP3 = '44'.repeat(32);
const EV = 'aa'.repeat(32);

function rec(idx, overrides = {}) {
  return {
    recordIdHex: idx.toString(16).padStart(64, '0'),
    agentIdHex: AGENT,
    counterpartyIdHex: CP1,
    sourceType: 'ESCROW_AGREEMENT',
    sourceIdHex: (idx + 1000).toString(16).padStart(64, '0'),
    outcome: 'COMPLETED',
    evidenceHashHex: EV,
    amountStroops: 10_000_000n,
    issuerAddress: 'GAVNAPBC4KWCUJNINBTD7XGR5XXJYF7Q44X7MPWF3BJVK2KNPZVZIOGD',
    ledgerSequence: 6280000 + idx,
    verificationStatus: 'CONFIRMED',
    supersededByRecordId: null,
    ...overrides,
  };
}

test('Phase 7 Adversarial 1: Zero records safe (no division by zero) & new agent confidence dampening', () => {
  const empty = computeReputationScore(AGENT, []);
  assert.equal(empty.scoreVersion, REPUTATION_SCORE_VERSION);
  assert.equal(empty.authoritative, false);
  assert.equal(empty.compositeScoreBps, 0);
  assert.equal(empty.confidenceTier, 'INSUFFICIENT_HISTORY');

  // 1 perfect completion must NOT yield 10000 bps (capped by LOW_CONFIDENCE dampener)
  const one = computeReputationScore(AGENT, [rec(1)]);
  assert.equal(one.confidenceTier, 'LOW_CONFIDENCE');
  assert.ok(one.compositeScoreBps <= 6750, `Expected <= 6750, got ${one.compositeScoreBps}`);
});

test('Phase 7 Adversarial 2: Excludes unconfirmed, superseded, duplicate-source, negative-amount, and self-rated records', () => {
  const inputs = [
    rec(1),
    // Duplicate source (different recordId, same sourceId) -> must NOT double-count
    rec(2, { sourceIdHex: rec(1).sourceIdHex }),
    // Unconfirmed -> excluded
    rec(3, { verificationStatus: 'PENDING' }),
    // Superseded -> excluded
    rec(4, { supersededByRecordId: 'ff'.repeat(32) }),
    // Negative amount -> excluded
    rec(5, { amountStroops: -100n }),
    // Self-rating -> excluded + flagged
    rec(6, { counterpartyIdHex: AGENT }),
  ];

  const score = computeReputationScore(AGENT, inputs);
  assert.equal(score.verifiedRecordCount, 1);
  assert.equal(score.counts.completions, 1);
  assert.equal(score.antiSybilClassification, 'SUSPICIOUS_PATTERN');
  assert.ok(score.flags.some((f) => f.flagType === 'SELF_RATING_ATTEMPT'));
});

test('Phase 7 Adversarial 3: Anti-Sybil detects counterparty concentration, micro-value farming, and circular loops without auto-labeling VERIFIED_VIOLATION', () => {
  const concentrated = Array.from({ length: 5 }, (_, i) =>
    rec(i + 1, { amountStroops: 10_000n }) // 0.001 XLM micro-farming + 100% single counterparty
  );
  const score = computeReputationScore(AGENT, concentrated, { reciprocalEdgeCount: 4 });
  assert.equal(score.antiSybilClassification, 'SUSPICIOUS_PATTERN');
  assert.notEqual(score.antiSybilClassification, 'VERIFIED_VIOLATION');
  assert.ok(score.flags.some((f) => f.flagType === 'COUNTERPARTY_CONCENTRATION'));
  assert.ok(score.flags.some((f) => f.flagType === 'LOW_VALUE_FARMING'));
  assert.ok(score.flags.some((f) => f.flagType === 'CIRCULAR_COUNTERPARTY_ACTIVITY'));
});

test('Phase 7 Adversarial 4: High confidence requires >= 10 verified records and >= 3 unique counterparties', () => {
  const cps = [CP1, CP2, CP3];
  const diverse = Array.from({ length: 10 }, (_, i) =>
    rec(i + 1, { counterpartyIdHex: cps[i % 3] })
  );
  const score = computeReputationScore(AGENT, diverse);
  assert.equal(score.confidenceTier, 'HIGH_CONFIDENCE');
  assert.equal(score.uniqueCounterparties, 3);
  assert.equal(score.antiSybilClassification, 'NORMAL');
  assert.ok(score.compositeScoreBps >= 9000);
});

test('Phase 7 Adversarial 5: Event indexer recognizes all 8 ReputationRegistry contract events', () => {
  const requiredEvents = [
    'registry_initialized',
    'registry_configuration_updated',
    'issuer_authorized',
    'issuer_suspended',
    'issuer_revoked',
    'reputation_record_created',
    'reputation_record_superseded',
    'agent_reputation_updated',
  ];
  for (const ev of requiredEvents) {
    assert.ok(KNOWN_CONTRACT_EVENTS.has(ev), `Missing ReputationRegistry event in decoder: ${ev}`);
  }
});

test('Phase 7 Adversarial 6: Reputation API enforces schema validation, methodology disclosure, and 404 on unknown records', async () => {
  const built = await buildApp();
  try {
    const rMeth = await built.app.inject({ method: 'GET', url: '/api/v1/reputation/score-methodology' });
    assert.equal(rMeth.statusCode, 200);
    assert.equal(rMeth.json().data.scoreVersion, REPUTATION_SCORE_VERSION);

    // Invalid non-hex agentId -> 400 validation error
    const rBad = await built.app.inject({ method: 'GET', url: '/api/v1/reputation/agents/not-a-hex-id' });
    assert.equal(rBad.statusCode, 400);

    // Unknown record -> 404
    const rNotFound = await built.app.inject({
      method: 'GET',
      url: `/api/v1/reputation/records/${'fe'.repeat(32)}`,
    });
    assert.equal(rNotFound.statusCode, 404);
  } finally {
    await built.app.close();
  }
});
