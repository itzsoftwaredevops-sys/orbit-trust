import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { buildApp } from '../../apps/api/dist/app.js';
import { OrbitTrust } from '../../packages/sdk/dist/index.js';

const require = createRequire(import.meta.url);
const nextBin = require.resolve('next/dist/bin/next');

async function waitForServer(url, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for Next.js server at ${url}`);
}

test('Phase 8 Full-Stack Integration: Next.js 15 production server + @orbit-trust/sdk + live API & Stellar Testnet', async () => {
  const built = await buildApp({
    port: 0,
    host: '127.0.0.1',
    databaseUrl:
      process.env.DATABASE_URL ?? 'postgresql://orbit:orbit_dev_password@127.0.0.1:5433/orbit_trust',
  });
  const apiAddr = await built.app.listen({ port: 0, host: '127.0.0.1' });
  const apiBase = `${apiAddr}/api/v1`;

  const nextPort = 3488;
  const nextBase = `http://127.0.0.1:${nextPort}`;
  const nextProc = spawn(process.execPath, [nextBin, 'start', '-p', String(nextPort), '-H', '127.0.0.1'], {
    cwd: `${process.cwd()}/apps/dashboard`,
    env: {
      ...process.env,
      ORBIT_TRUST_API_URL: apiBase,
    },
    stdio: 'pipe',
  });

  try {
    await waitForServer(`${nextBase}/login`);

    // 1. Verify SDK queries live API
    const orbit = new OrbitTrust({ baseUrl: apiBase, network: 'stellar:testnet' });
    const [net, contracts, rep] = await Promise.all([
      orbit.network.getInfo(),
      orbit.network.getContracts(),
      orbit.reputation.getAgent('081ea8e930f815fa380360993555c337359dc19b009dc5735870ce2510f176c2'),
    ]);
    assert.equal(net.protocolVersion, 30);
    assert.equal(Object.keys(contracts.contracts).length, 5);
    assert.equal(rep.score.compositeScoreBps, 7933);

    // 2. Verify all 11 Dashboard routes return 200, security headers, zero secret leakage, and live data
    const routes = [
      '/',
      '/agents',
      '/policies',
      '/agreements',
      '/payments',
      '/proofs',
      '/reputation',
      '/transactions',
      '/developers',
      '/settings',
      '/login',
    ];
    for (const route of routes) {
      const res = await fetch(`${nextBase}${route}`);
      assert.equal(res.status, 200, `Expected 200 on ${route}, got ${res.status}`);
      assert.equal(res.headers.get('x-frame-options'), 'DENY');
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      const html = await res.text();
      assert.ok(!/\bS[A-Z2-7]{55}\b/.test(html), `Secret key pattern detected in SSR HTML of ${route}`);

      if (route === '/payments') {
        assert.ok(html.includes('rcpt_32c8d1860fb404c57eaf1381e8fc67c9'), 'Payments page must display real x402 receipt');
      }
      if (route === '/reputation') {
        assert.ok(html.includes('79.33') && html.includes('7933'), 'Reputation page must match SDK composite score 79.33% (7933 bps)');
        assert.ok(html.includes('reputation-score-v1'), 'Reputation page must display score version');
      }
      if (route === '/proofs') {
        assert.ok(html.includes('CCPZY7LE5X'), 'Proofs page must display live ProofVerifier contract');
      }
    }

    // 3. Verify /api/auth/login rejects invalid credentials with 401 and sets no session cookie
    const badLogin = await fetch(`${nextBase}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@orbit-trust.io', password: 'wrongpassword123' }),
    });
    assert.equal(badLogin.status, 401);
    assert.equal(badLogin.headers.get('set-cookie'), null);
  } finally {
    nextProc.kill('SIGTERM');
    await built.app.close();
  }
});
