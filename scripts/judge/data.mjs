import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const evidence = JSON.parse(readFileSync('deployments/testnet/phase9-reconciliation-evidence.json','utf8'));
export const contracts = Object.fromEntries(evidence.contractChecks.map(x => [x.key, x.contractId]));
export const payment = evidence.txChecks.find(t => t.label.startsWith('Phase 6 '));
assert.equal(Object.keys(contracts).length, 5);
assert.match(payment.txHash, /^[a-f0-9]{64}$/);

// Only columns used by public routes. Legacy IDs, amounts and ledger numbers remain strings.
export const tables = {
  agents: 'id agent_id_hex owner_public_key status chain_status created_at',
  agreements: 'id agreement_id_hex state payment_amount buyer_owner provider_owner created_at',
  policies: 'id agent_id policy_id_hex status max_per_tx max_cumulative allowed_asset expires_at created_at',
  transactions: 'id method status contract_id created_at',
  contract_events: 'id contract_name event_type ledger_sequence tx_hash indexed_at',
  indexer_cursors: 'contract_name contract_id last_processed_ledger events_indexed_total last_run_status updated_at',
  payment_receipts: 'receipt_id protocol protocol_version amount ledger_sequence settlement_status transaction_hash confirmed_at',
  reputation_records: 'record_id_hex agent_id_hex counterparty_id_hex source_type source_id_hex outcome evidence_hash_hex amount_stroops issuer_address ledger_sequence verification_status superseded_by_record_id',
  reputation_flags: 'classification'
};
export const columns = name => tables[name].split(' ');
export const pgType = c => c.endsWith('_at') ? 'timestamptz' :
  c === 'ledger_sequence' ? 'bigint' : c === 'protocol_version' ? 'integer' : 'text';
export function checkCounts(data, confirmed = data.reputation_records.filter(r => r.verification_status === 'CONFIRMED').length) {
  assert.equal(data.contract_events.length, evidence.dbChecks.indexedContractEvents, 'Event count differs from Phase 9');
  assert.equal(confirmed,
    evidence.dbChecks.confirmedReputationRecords, 'Reputation count differs from Phase 9');
  assert(data.payment_receipts.some(r => r.transaction_hash === payment.txHash &&
    r.settlement_status === 'CONFIRMED' && Number(r.amount) === 5000000 &&
    Number(r.ledger_sequence) === payment.ledger), 'Phase 6 receipt differs');
  assert(data.agents.length && data.agreements.length, 'Missing agents or agreements');
  const cursors = data.indexer_cursors.map(r => r.contract_id);
  assert(cursors.length === 5 && Object.values(contracts).every(id => cursors.includes(id)), 'Incorrect contract cursors');
}
export function validate(d) {
  assert.deepEqual(Object.keys(d).sort(),Object.keys(tables).sort());
  for (const t of Object.keys(tables)) {
    assert(Array.isArray(d[t]) && d[t].length <= 1000);
    for (const r of d[t]) {
      assert.deepEqual(Object.keys(r).sort(),columns(t).sort());
      for (const v of Object.values(r)) {
        assert(v === null || (typeof v === 'string' && v.length < 512 &&
          !/S[A-Z2-7]{55}|:\/\/|@|\bBearer\s|PRIVATE KEY|[\r\n]/i.test(v)), 'Review excluded or suspicious value locally');
      }
    }
  }
  checkCounts(d);
}
export function databaseURL(raw, role) {
  const u = new URL(raw);
  assert(['postgres:', 'postgresql:'].includes(u.protocol) && u.password && u.username);
  assert(!u.hash && u.pathname.length > 1);
  if (role === 'source') {
    assert(['localhost','127.0.0.1','[::1]'].includes(u.hostname) && !u.search);
  } else {
    assert(/^[a-z0-9.-]+\.neon\.tech$/.test(u.hostname) && u.pathname === '/orbit_judge');
    assert([...u.searchParams.keys()].every(k => ['sslmode','channel_binding'].includes(k)));
    assert.equal(u.searchParams.getAll('sslmode').length, 1);
    assert(['require','verify-full'].includes(u.searchParams.get('sslmode')));
    if (role === 'reader') assert.equal(u.username, 'orbit_judge_reader');
    else {
      assert.equal(role,'owner');
      assert(!u.hostname.includes('-pooler.') && u.username !== 'orbit_judge_reader');
    }
  }
  return raw;
}
