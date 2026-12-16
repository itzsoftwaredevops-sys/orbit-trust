import assert from 'node:assert/strict';
import test from 'node:test';
import { nativeToScVal } from '@orbit-trust/stellar-client';
import {
  buildDeterministicEventUid,
  decodeSorobanEvent,
  toJsonSafe,
} from './decoder.js';
import {
  StellarEventIndexer,
  loadContractTargetsFromManifest,
} from './indexer.js';

test('buildDeterministicEventUid and toJsonSafe produce deterministic JSON-safe values', () => {
  const uid = buildDeterministicEventUid(
    'testnet',
    'CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP',
    '0026958636537892864-0000000000'
  );
  assert.equal(
    uid,
    'testnet:CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP:0026958636537892864-0000000000'
  );

  const safe = toJsonSafe({
    amount: 10_000_000n,
    hash: Buffer.from([0xab, 0xcd]),
  }) as Record<string, unknown>;
  assert.equal(safe.amount, '10000000');
  assert.equal(safe.hash, 'abcd');
});

test('decodeSorobanEvent decodes known Phase 1 contract events', () => {
  const decoded = decodeSorobanEvent(
    {
      id: '12345-0000000000',
      ledger: 6276849,
      ledgerClosedAt: '2026-12-16T07:58:20Z',
      txHash: '2b4210e25499545a9741cf891976d77cf5e0aca2ac547e804d38f04f49ae5297',
      topic: [nativeToScVal('payment_released', { type: 'symbol' })],
      value: nativeToScVal({ amount: 10_000_000n }),
    },
    'CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX',
    'TrustEscrow'
  );

  assert.equal(decoded.eventType, 'payment_released');
  assert.equal(decoded.contractName, 'TrustEscrow');
  assert.equal(decoded.payload.amount, '10000000');
});

test('live Testnet event backfill, persistence, cursor advancement, and deduplication', async (t) => {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    t.skip('DATABASE_URL not set; skipping live PostgreSQL + Testnet indexer integration test');
    return;
  }

  const targets = loadContractTargetsFromManifest(
    new URL('../../../deployments/testnet/deployment-manifest.json', import.meta.url).pathname
      .replace(/^\/([A-Za-z]:)/, '$1')
  );
  assert.equal(targets.length, 5);

  const indexer = new StellarEventIndexer({ databaseUrl: dbUrl, targets });
  try {
    // First pass: backfill from deployment ledger (6276795) -> fetches real Phase 2 events
    const firstPass = await indexer.runOnce(6276795);
    const totalFetched = firstPass.reduce((acc, s) => acc + s.fetchedCount, 0);
    const totalVerifiedTxs = firstPass.reduce((acc, s) => acc + s.verifiedTxCount, 0);
    assert.ok(totalFetched >= 23, `Expected at least 23 real Testnet events, got ${totalFetched}`);
    assert.ok(totalVerifiedTxs >= 1, 'Expected verified transactions from Soroban RPC');

    // Second pass from SAME ledger: DB UNIQUE(event_uid) must skip 100% as duplicates
    const secondPass = await indexer.runOnce(6276795);
    const secondInserted = secondPass.reduce((acc, s) => acc + s.insertedCount, 0);
    const secondDuplicates = secondPass.reduce((acc, s) => acc + s.duplicatesSkipped, 0);
    assert.equal(secondInserted, 0, 'Re-indexing same ledger range must insert 0 duplicates');
    assert.equal(secondDuplicates, totalFetched, 'All re-fetched events must be skipped as duplicates');
  } finally {
    await indexer.close();
  }
});
