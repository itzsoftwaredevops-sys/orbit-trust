import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { Keypair } from '@orbit-trust/stellar-client';
import { buildApp } from './app.js';
import { hashPassword, verifyPassword } from './security.js';

test('scrypt password hashing verifies valid passwords and rejects wrong passwords', () => {
  const hash = hashPassword('StrongOrbitPass!2026');
  assert.ok(hash.startsWith('scrypt:'));
  assert.equal(verifyPassword('StrongOrbitPass!2026', hash), true);
  assert.equal(verifyPassword('WrongPassword', hash), false);
});

test('Full Fastify API v1 integration: auth, BOLA, agents, policies, agreements, OpenAPI, and live Stellar Testnet', async (t) => {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    t.skip('DATABASE_URL not set; skipping PostgreSQL + Fastify API integration test');
    return;
  }

  const { app } = await buildApp({ databaseUrl: dbUrl, rateLimitMax: 200 });
  try {
    // 1. Health, Ready, and OpenAPI spec
    const healthRes = await app.inject({ method: 'GET', url: '/health' });
    assert.equal(healthRes.statusCode, 200);
    assert.ok(healthRes.headers['x-request-id']);

    const readyRes = await app.inject({ method: 'GET', url: '/ready' });
    assert.equal(readyRes.statusCode, 200);
    assert.equal(readyRes.json().database, 'connected');

    const openapiRes = await app.inject({ method: 'GET', url: '/docs/json' });
    assert.equal(openapiRes.statusCode, 200);
    assert.equal(openapiRes.json().info.title, 'ORBIT TRUST REST API');

    // 2. Auth: register User A & User B, login, /me, unauthorized check
    const emailA = `usera-${randomBytes(4).toString('hex')}@orbit-trust.local`;
    const emailB = `userb-${randomBytes(4).toString('hex')}@orbit-trust.local`;

    const regA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: { email: emailA, displayName: 'User A', password: 'OrbitPasswordA!2026' },
    });
    assert.equal(regA.statusCode, 201);
    const tokenA = regA.json().data.accessToken as string;

    const regB = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: { email: emailB, displayName: 'User B', password: 'OrbitPasswordB!2026' },
    });
    assert.equal(regB.statusCode, 201);
    const tokenB = regB.json().data.accessToken as string;

    const meUnauth = await app.inject({ method: 'GET', url: '/api/v1/auth/me' });
    assert.equal(meUnauth.statusCode, 401);

    const meA = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: `Bearer ${tokenA}` },
    });
    assert.equal(meA.statusCode, 200);
    assert.equal(meA.json().data.email, emailA);

    // 3. Agents + Idempotency + BOLA cross-user protection
    const ownerPub = Keypair.random().publicKey();
    const agentPayload = {
      agentIdHex: randomBytes(32).toString('hex'),
      ownerPublicKey: ownerPub,
      keyCommitmentHex: randomBytes(32).toString('hex'),
      metadataUri: 'https://orbit-trust.io/agents/api-test.json',
      metadataHashHex: randomBytes(32).toString('hex'),
    };
    const idemKey = `idem-${randomBytes(8).toString('hex')}`;

    const createAgent1 = await app.inject({
      method: 'POST',
      url: '/api/v1/agents',
      headers: { authorization: `Bearer ${tokenA}`, 'idempotency-key': idemKey },
      payload: agentPayload,
    });
    assert.equal(createAgent1.statusCode, 201);
    assert.equal(createAgent1.json().data.agent.chain_status, 'PENDING');
    assert.equal(createAgent1.json().data.transaction.status, 'AWAITING_SIGNATURE');
    const agentId = createAgent1.json().data.agent.id as string;

    // Replay with same Idempotency-Key returns cached response without duplicate insert
    const createAgentReplay = await app.inject({
      method: 'POST',
      url: '/api/v1/agents',
      headers: { authorization: `Bearer ${tokenA}`, 'idempotency-key': idemKey },
      payload: agentPayload,
    });
    assert.equal(createAgentReplay.statusCode, 201);
    assert.equal(createAgentReplay.headers['x-idempotent-replay'], 'true');
    assert.equal(createAgentReplay.json().data.agent.id, agentId);

    // User B attempting to modify User A's agent must receive 403 Forbidden (BOLA)
    const bolaPatch = await app.inject({
      method: 'PATCH',
      url: `/api/v1/agents/${agentId}`,
      headers: { authorization: `Bearer ${tokenB}` },
      payload: {
        metadataUri: 'https://evil.example/hijack.json',
        metadataHashHex: randomBytes(32).toString('hex'),
      },
    });
    assert.equal(bolaPatch.statusCode, 403);

    // 4. Policies: create, check, revoke
    const providerPub = Keypair.random().publicKey();
    const createPolicy = await app.inject({
      method: 'POST',
      url: `/api/v1/agents/${agentId}/policies`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        policyIdHex: randomBytes(32).toString('hex'),
        allowedAsset: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
        maxPerTx: '10000000',
        maxCumulative: '20000000',
        allowedCounterparties: [providerPub],
        validFrom: new Date(Date.now() - 60_000).toISOString(),
        expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      },
    });
    assert.equal(createPolicy.statusCode, 201);
    const policyId = createPolicy.json().data.id as string;

    const checkPolicyOk = await app.inject({
      method: 'POST',
      url: `/api/v1/policies/${policyId}/check`,
      payload: {
        asset: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
        counterparty: providerPub,
        amount: '5000000',
      },
    });
    assert.equal(checkPolicyOk.statusCode, 200);
    assert.equal(checkPolicyOk.json().data.allowed, true);

    const revokePolicy = await app.inject({
      method: 'POST',
      url: `/api/v1/policies/${policyId}/revoke`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    assert.equal(revokePolicy.statusCode, 200);
    assert.equal(revokePolicy.json().data.status, 'REVOKED');

    // 5. Agreements & Escrow
    const createAg = await app.inject({
      method: 'POST',
      url: '/api/v1/agreements',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        agreementIdHex: randomBytes(32).toString('hex'),
        buyerAgentHex: agentPayload.agentIdHex,
        providerAgentHex: randomBytes(32).toString('hex'),
        buyerOwner: ownerPub,
        providerOwner: providerPub,
        arbitrator: Keypair.random().publicKey(),
        paymentAsset: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
        paymentAmount: '10000000',
        taskDescriptionHash: randomBytes(32).toString('hex'),
        acceptanceCriteriaHash: randomBytes(32).toString('hex'),
        deadline: new Date(Date.now() + 3_600_000).toISOString(),
      },
    });
    assert.equal(createAg.statusCode, 201);
    const agreementId = createAg.json().data.agreement.id as string;

    const fundIntent = await app.inject({
      method: 'POST',
      url: `/api/v1/agreements/${agreementId}/fund`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    assert.equal(fundIntent.statusCode, 202);
    assert.equal(fundIntent.json().data.transaction.status, 'AWAITING_SIGNATURE');

    const escrowGet = await app.inject({ method: 'GET', url: `/api/v1/escrows/${agreementId}` });
    assert.equal(escrowGet.statusCode, 200);

    // 6. Live Blockchain & Indexed Event Endpoints
    const netRes = await app.inject({ method: 'GET', url: '/api/v1/network' });
    assert.equal(netRes.statusCode, 200);
    assert.equal(netRes.json().data.protocolVersion, 30);

    const contractsRes = await app.inject({ method: 'GET', url: '/api/v1/contracts' });
    assert.equal(contractsRes.statusCode, 200);
    assert.equal(
      contractsRes.json().data.contracts.trustEscrow,
      'CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX'
    );

    // Independently verify real Phase 2 1-XLM settlement tx hash via Soroban RPC
    const txRes = await app.inject({
      method: 'GET',
      url: '/api/v1/transactions/2b4210e25499545a9741cf891976d77cf5e0aca2ac547e804d38f04f49ae5297',
    });
    assert.equal(txRes.statusCode, 200);
    assert.equal(txRes.json().data.status, 'SUCCESS');
    assert.equal(txRes.json().data.ledger, 6276849);

    const eventsRes = await app.inject({ method: 'GET', url: '/api/v1/events?limit=50' });
    assert.equal(eventsRes.statusCode, 200);
    assert.ok(eventsRes.json().data.length >= 23);

    const indexerStatus = await app.inject({ method: 'GET', url: '/api/v1/indexer/status' });
    assert.equal(indexerStatus.statusCode, 200);
    assert.ok(indexerStatus.json().data.totalIndexedEvents >= 23);

    // 7. Logout revokes session
    const logoutRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      headers: { authorization: `Bearer ${tokenA}` },
    });
    assert.equal(logoutRes.statusCode, 200);
    const meAfterLogout = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: `Bearer ${tokenA}` },
    });
    assert.equal(meAfterLogout.statusCode, 401);
  } finally {
    await app.close();
  }
});
