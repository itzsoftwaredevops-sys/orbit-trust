#!/usr/bin/env node
import assert from 'node:assert/strict';
import { buildApp } from '../apps/api/dist/app.js';
import { runBasicAgentExample } from '../examples/basic-agent/index.mjs';
import { runPaidHttpExample } from '../examples/paid-http-service/index.mjs';
import { runReputationExample } from '../examples/reputation-verification/index.mjs';

async function main() {
  const built = await buildApp({
    port: 0,
    host: '127.0.0.1',
    databaseUrl:
      process.env.DATABASE_URL ?? 'postgresql://orbit:orbit_dev_password@127.0.0.1:5433/orbit_trust',
  });
  const address = await built.app.listen({ port: 0, host: '127.0.0.1' });
  const apiBase = `${address}/api/v1`;

  try {
    const basic = await runBasicAgentExample(apiBase);
    assert.equal(basic.network.protocolVersion, 30);
    assert.equal(basic.contractsCount, 5);
    console.log('✅ Example 1 (basic-agent):', JSON.stringify(basic));

    const paid = await runPaidHttpExample(apiBase);
    assert.equal(paid.mppStellarSupported, false);
    assert.ok(paid.persistedReceiptsCount >= 1);
    assert.ok(paid.demoTxHash);
    console.log('✅ Example 2 (paid-http-service):', JSON.stringify(paid));

    const rep = await runReputationExample(apiBase);
    assert.equal(rep.scoreVersion, 'reputation-score-v1');
    assert.equal(rep.verifiedRecordCount, 3);
    assert.equal(rep.firstRecordRpcVerified, true);
    console.log('✅ Example 3 (reputation-verification):', JSON.stringify(rep));
  } finally {
    await built.app.close();
  }
}

main().catch((err) => {
  console.error('SDK examples runner failed:', err);
  process.exit(1);
});
