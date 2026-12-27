import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { databaseURL, contracts, tables, columns, validate, payment } from './data.mjs';

test('contract identifiers match the checked-in deployment manifest', () => {
  const m = JSON.parse(readFileSync('deployments/testnet/deployment-manifest.json','utf8'));
  assert.equal(m.network.name,'testnet');
  assert.deepEqual(Object.fromEntries(Object.entries(m.contracts).map(([k,v])=>[k,v.contractId])),contracts);
});
test('public fields exist in the pinned migrations', () => {
  const sql = ['0001_initial_schema','0002_agentic_payments','0003_reputation_registry']
    .map(n=>readFileSync('infrastructure/database/migrations/'+n+'.sql','utf8')).join('\n');
  for (const name of Object.keys(tables)) {
    const ddl = sql.split(new RegExp('CREATE TABLE (?:IF NOT EXISTS )?'+name+'\\s*\\(','i'))[1]?.split(');')[0];
    assert(ddl,name);
    for (const field of [...columns(name),...(name==='reputation_flags' ? [] : ['network'])])
      assert.match(ddl,new RegExp('^\\s*'+field+'\\s','im'),name+'.'+field);
    assert(!columns(name).some(c=>/json|xdr|password|token|user_id|metadata_uri|idempotency|email/.test(c)));
  }
});
test('connection roles, database and TLS cannot be interchanged', () => {
  const local='postgresql://dev:example@localhost:5433/orbit_trust';
  const reader='postgresql://orbit_judge_reader:example@ep-example.neon.tech/orbit_judge?sslmode=require';
  const owner=reader.replace('orbit_judge_reader','owner');
  for (const [raw,role] of [[local,'source'],[reader,'reader'],[owner,'owner']])
    assert.equal(databaseURL(raw,role),raw);
  for (const [raw,role] of [[local,'owner'],[reader,'source'],[owner,'reader'],[reader,'owner'],
    [reader.replace('require','disable'),'reader'],[owner.replace('/orbit_judge','/real'),'owner'],
    [owner.replace('.neon.tech','.neon.tech.example'),'owner'],[local+'?host=other','source']])
    assert.throws(()=>databaseURL(raw,role));
});
test('incomplete snapshots and unapproved fields are refused', () => {
  const empty = Object.fromEntries(Object.keys(tables).map(k=>[k,[]]));
  assert.throws(()=>validate(empty),/Event count/);
  assert.throws(()=>validate({...empty,users:[]}));
  assert.throws(()=>validate({...empty,agents:[{email:'private'}]}));
  assert.match(payment.txHash,/^238d97d6/);
});
