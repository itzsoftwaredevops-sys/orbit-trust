// Run from the repo root. GET requests only, no credentials or payments.
import assert from 'node:assert/strict';
import { contracts, checkCounts, payment } from './data.mjs';
const [api='https://api.orbit-trust.xyz', site='https://orbit-trust.xyz'] = process.argv.slice(2);
function origin(url) {
  const u = new URL(url);
  assert.equal(url,u.origin,'Use a bare origin with no trailing slash');
  assert(u.protocol === 'https:' || ['localhost','127.0.0.1'].includes(u.hostname));
}
origin(api);
if (site !== '-') origin(site);
async function read(base, path, status=200, html=false) {
  const res = await fetch(base+path, { redirect:'manual', signal:AbortSignal.timeout(100000) });
  assert.equal(res.status,status, path+' status');
  const body = html ? await res.text() : await res.json();
  if (!html && status===200) assert.equal(body.ok,true,path+' API envelope');
  console.log(res.status,path);
  return body;
}
const get = async (path) => (await read(api,'/api/v1/'+path)).data;
assert.equal((await read(api,'/ready')).database,'connected');
assert.equal((await read(api,'/api/v1/auth/me',404)).error.code,'JUDGE_READ_ONLY');
const net = await get('network');
assert(net.network === 'testnet' && net.status === 'healthy' && Number(net.latestLedger)>0);
assert.deepEqual((await get('contracts')).contracts,contracts);
const idx = await get('indexer/status');
const events = await get('events?limit=50');
const agents = await get('agents?limit=50');
const agreements = await get('agreements?limit=50');
const receipts = await get('payments/receipts?limit=50');
const analytics = await get('reputation/analytics');
assert.equal(idx.totalIndexedEvents,events.length);
assert.equal(analytics.totalVerifiedRecords,3);
checkCounts({agents,agreements,contract_events:events,indexer_cursors:idx.contracts,payment_receipts:receipts}, analytics.totalVerifiedRecords);
assert(Array.isArray(await get('transactions?limit=30')));
assert(Array.isArray(await get('agents/'+agents[0].id+'/policies')));
assert((await get('reputation/leaderboard?minRecords=1&limit=25')).length);
assert((await get('payments/demo-evidence')).receipt.transactionHash===payment.txHash);
assert.equal((await get('reputation/demo-evidence')).contractId,contracts.reputationRegistry);
assert.equal((await get('crypto/proof-verifier/evidence')).contractId,contracts.proofVerifier);
for (const p of ['crypto/capabilities','reputation/score-methodology','mpp/capabilities']) assert(await get(p));
if (site !== '-') {
  for (const p of ['/','/agents','/agreements','/policies','/transactions','/payments','/proofs','/reputation','/developers','/settings']) {
    const html = await read(site,p,200,true);
    assert(html.includes('Read-only Stellar Testnet demo') && !/API Offline|Some data is unavailable|Application error/i.test(html),p);
    if (p === '/') assert(html.includes('Protocol Overview') && html.includes(contracts.agentRegistry) && html.includes('>47<'));
  }
  const redirect = await fetch(site+'/login',{redirect:'manual',signal:AbortSignal.timeout(30000)});
  assert([307,308].includes(redirect.status) && new URL(redirect.headers.get('location'),site).href===site+'/');
}
console.log('Passed read-only checks for',api,site,'— inspect the rendered evidence and DNS separately.');
