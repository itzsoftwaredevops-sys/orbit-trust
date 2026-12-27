import { readFileSync, writeFileSync, realpathSync } from 'node:fs';
import { resolve, dirname, basename, relative, isAbsolute, sep } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import pg from 'pg';
import { tables, columns, pgType, validate, databaseURL } from './data.mjs';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const [, , mode, file, approval] = process.argv;
let inTransaction = false;
let client, stage = 'checking input';
async function main() {
  assert(['export','import'].includes(mode) && file);
  const path = mode === 'export' ? resolve(realpathSync(dirname(file)), basename(file)) : realpathSync(file);
  const rel = relative(realpathSync('.'),path);
  assert(rel.startsWith('..'+sep) || isAbsolute(rel), 'Use a private folder outside the checkout');
  if (mode === 'export') {
    stage = 'connecting to the local database';
    client = new pg.Client({ connectionString: databaseURL(process.env.ORBIT_LOCAL_URL,'source') });
    await client.connect();
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const data = {};
    for (const t of Object.keys(tables)) {
      stage = 'reading ' + t;
      const fields = columns(t).map(c => `${c}::text AS ${c}`);
      const network = t === 'payment_receipts' ? 'stellar:testnet' : 'testnet';
      const filter = t === 'reputation_flags' ? '' : ` WHERE network = '${network}'`;
      data[t] = (await client.query(`SELECT ${fields.join(',')} FROM public.${t}${filter} LIMIT 1001`)).rows;
    }
    await client.query('ROLLBACK');
    stage = 'checking scope, 47 events, 5 cursors, 3 confirmed records and the 0.5 XLM receipt';
    validate(data);
    const bytes = JSON.stringify(data,null,2)+'\n';
    stage = 'saving to a new private file';
    writeFileSync(path,bytes,{flag:'wx',mode:0o600});
    console.table(Object.entries(data).map(([table,rows])=>({table,count:rows.length})));
    console.log('Review all exported fields locally before approving SHA-256',sha(bytes));
    return;
  }

  stage = 'checking reviewed digest and data';
  const bytes = readFileSync(path);
  assert.equal(sha(bytes),approval);
  const data = JSON.parse(bytes);
  validate(data);
  stage = 'checking a fresh, dedicated Neon target';
  client = new pg.Client({ connectionString: databaseURL(process.env.ORBIT_NEON_OWNER_URL,'owner') });
  await client.connect();
  await client.query('BEGIN');
  inTransaction = true;
  const target = (await client.query(`SELECT current_database() AS db,
    EXISTS (SELECT FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind IN ('r','v','p','m','f')) AS occupied,
    EXISTS (SELECT FROM pg_roles WHERE rolname='orbit_judge_reader' AND rolcanlogin AND NOT rolsuper AND NOT rolcreaterole AND NOT rolcreatedb) AS reader,
    EXISTS (SELECT FROM pg_auth_members WHERE member='orbit_judge_reader'::regrole) AS member`)).rows[0];
  assert(target.db === 'orbit_judge' && !target.occupied && target.reader && !target.member);
  await client.query('REVOKE CREATE ON SCHEMA public FROM PUBLIC, orbit_judge_reader');
  await client.query('GRANT USAGE ON SCHEMA public TO orbit_judge_reader');
  for (const t of Object.keys(tables)) {
    stage = 'creating public projection for ' + t;
    const cols = columns(t);
    await client.query(`CREATE TABLE public.${t} (${cols.map(c=>c+' '+pgType(c)).join(',')})`);
    const result = await client.query(`INSERT INTO public.${t} SELECT * FROM jsonb_populate_recordset(NULL::public.${t}, $1::jsonb)`,[JSON.stringify(data[t])]);
    assert.equal(result.rowCount,data[t].length);
    await client.query(`REVOKE ALL ON public.${t} FROM PUBLIC, orbit_judge_reader`);
    await client.query(`GRANT SELECT ON public.${t} TO orbit_judge_reader`);
  }
  stage = 'committing the reviewed snapshot';
  await client.query('COMMIT');
  console.log('Imported reviewed snapshot',approval);
}
try { await main(); }
catch (e) {
  if (inTransaction) await client.query('ROLLBACK').catch(()=>{});
  console.error('Stopped while '+stage+'. Check the guide. Error code:',String(e.code || 'validation').slice(0,28));
  process.exitCode=1;
} finally { if (client) await client.end().catch(()=>{}); }
