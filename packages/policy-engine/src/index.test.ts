import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateSpendingPolicy, type SpendingPolicySnapshot } from './index.js';

const basePolicy: SpendingPolicySnapshot = {
  policyIdHex: '11'.repeat(32),
  agentIdHex: '22'.repeat(32),
  status: 'ACTIVE',
  allowedAsset: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
  maxPerTx: 20_000_000n, // 2 XLM
  maxCumulative: 50_000_000n, // 5 XLM
  spentAmount: 35_000_000n,
  reservedAmount: 5_000_000n,
  allowedCounterparties: ['GPROVIDER'],
  validFromMs: 1_000,
  expiresAtMs: 10_000,
};

test('evaluateSpendingPolicy enforces per-tx, cumulative, revoked, and counterparty limits', () => {
  const ok = evaluateSpendingPolicy(basePolicy, {
    asset: basePolicy.allowedAsset,
    counterparty: 'GPROVIDER',
    amount: 10_000_000n,
    nowMs: 5_000,
  });
  assert.equal(ok.allowed, true);
  assert.equal(ok.authoritative, false);

  const overPerTx = evaluateSpendingPolicy(basePolicy, {
    asset: basePolicy.allowedAsset,
    counterparty: 'GPROVIDER',
    amount: 25_000_000n,
    nowMs: 5_000,
  });
  assert.equal(overPerTx.allowed, false);
  assert.ok(overPerTx.reasons.includes('EXCEEDS_PER_TX_LIMIT'));

  const overCum = evaluateSpendingPolicy(basePolicy, {
    asset: basePolicy.allowedAsset,
    counterparty: 'GPROVIDER',
    amount: 15_000_000n,
    nowMs: 5_000,
  });
  assert.equal(overCum.allowed, false);
  assert.ok(overCum.reasons.includes('EXCEEDS_CUMULATIVE_LIMIT'));

  const revoked = evaluateSpendingPolicy(
    { ...basePolicy, status: 'REVOKED' },
    {
      asset: basePolicy.allowedAsset,
      counterparty: 'GPROVIDER',
      amount: 1_000_000n,
      nowMs: 5_000,
    }
  );
  assert.equal(revoked.allowed, false);
  assert.ok(revoked.reasons.includes('POLICY_REVOKED'));
});
