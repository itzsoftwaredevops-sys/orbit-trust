import assert from 'node:assert/strict';
import { buildApp } from '../../apps/api/dist/app.js';
import { tables, columns, databaseURL, contracts, checkCounts } from './data.mjs';

const env = process.env;
let api;
let stage = 'environment';
try {
  assert.equal(env.ORBIT_JUDGE_MODE,'1');
  assert(!env.X402_FACILITATOR_SECRET_KEY && !env.ORBIT_TRUST_ACCESS_TOKEN);
  assert.equal(env.STELLAR_NETWORK,'testnet');
  assert.equal(env.STELLAR_RPC_URL,'https://soroban-testnet.stellar.org');
  assert.equal(env.API_CORS_ORIGIN,'https://orbit-trust.xyz');
  databaseURL(env.DATABASE_URL,'reader');
  env.API_PORT = env.PORT || '10000';
  env.API_HOST = '0.0.0.0';
  stage = 'manifest and read-only guard';
  api = await buildApp();
  assert.deepEqual(api.config.contracts,contracts);
  const {app, pool, config} = api;
  const denied = await app.inject({method:'GET',url:'/api/v1/auth/me'});
  assert(denied.statusCode === 404 && denied.json().error.code === 'JUDGE_READ_ONLY');
  stage = 'reader and schema';
  const result = await pool.query(`SELECT current_user AS usr, current_database() AS db,
    current_setting('transaction_read_only') AS ro,
    has_schema_privilege('public','CREATE') AS can_create`);
  const row = result.rows[0];
  assert(row.usr === 'orbit_judge_reader' && row.db === 'orbit_judge' && row.ro === 'on' && !row.can_create);
  const data = {};
  for (const t of Object.keys(tables)) {
    stage = 'read-only projection for '+t;
    const rights = await pool.query("SELECT has_table_privilege($1,'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES') AS writable",['public.'+t]);
    assert.equal(rights.rows[0].writable,false);
    const read = await pool.query('SELECT * FROM public.'+t+' LIMIT 1001');
    assert.deepEqual(read.fields.map(f=>f.name),columns(t));
    data[t]=read.rows;
  }
  stage = 'reconciling evidence';
  checkCounts(data);
  stage = 'binding HTTP';
  for (const sig of ['SIGTERM','SIGINT']) process.once(sig,async()=>{await app.close(); process.exit(0);});
  await app.listen({host:config.host,port:config.port});
  console.log('Judge API ready on port',config.port);
} catch {
  console.error('Judge API stopped at '+stage+'. Check the deployment guide.');
  if (api) await api.app.close().catch(()=>{});
  process.exitCode=1;
}
