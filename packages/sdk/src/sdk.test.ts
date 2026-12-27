import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AuthenticationError,
  NotFoundError,
  OrbitTrust,
  PaymentError,
  SettlementUnknownError,
  ValidationError,
} from './index.js';
import { OrbitTrust as BrowserOrbitTrust } from './browser.js';
import { createOrbitTrustFromEnv } from './server.js';

test('SDK validates configuration and rejects non-Testnet networks', () => {
  assert.throws(() => new OrbitTrust({ baseUrl: 'not-a-url' }), ValidationError);
  assert.throws(
    () =>
      new OrbitTrust({
        baseUrl: 'http://127.0.0.1:4000/api/v1',
        network: 'stellar:pubnet' as 'stellar:testnet',
      }),
    ValidationError
  );
  const browserClient = new BrowserOrbitTrust({ baseUrl: 'http://127.0.0.1:4000/api/v1' });
  assert.equal(browserClient.http.network, 'stellar:testnet');
  const serverClient = createOrbitTrustFromEnv({ ORBIT_TRUST_API_URL: 'http://127.0.0.1:4000/api/v1' });
  assert.equal(serverClient.http.baseUrl, 'http://127.0.0.1:4000/api/v1');
});

test('SDK maps HTTP errors, redacts secrets, retries safe GETs, and never auto-retries financial mutations', async () => {
  let getCalls = 0;
  let postCalls = 0;
  let seenIdempotencyKey: string | null = null;

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const headers = (init?.headers ?? {}) as Record<string, string>;

    if (url.endsWith('/network')) {
      getCalls++;
      if (getCalls === 1) {
        return new Response(JSON.stringify({ ok: false, error: { code: 'TEMP', message: 'retry me' } }), {
          status: 503,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({ ok: true, data: { network: 'testnet', protocolVersion: 30, latestLedger: 6280100 } }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.endsWith('/agents') && method === 'POST') {
      postCalls++;
      seenIdempotencyKey = headers['Idempotency-Key'] ?? null;
      return new Response(
        JSON.stringify({
          ok: false,
          error: {
            code: 'UNAUTHORIZED',
            message: `Denied for secret ${'S' + 'A'.repeat(55)}`,
          },
        }),
        { status: 401, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('/payments/receipts/missing')) {
      return new Response(JSON.stringify({ ok: false, error: { code: 'NOT_FOUND', message: 'Not found' } }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (url.includes('/paid')) {
      return new Response(
        JSON.stringify({ ok: false, error: { code: 'PAYMENT_REQUIRED', message: 'Pay 0.5 XLM' } }),
        { status: 402, headers: { 'content-type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ ok: true, data: {} }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };

  const orbit = new OrbitTrust({
    baseUrl: 'http://127.0.0.1:4000/api/v1',
    fetchImpl: mockFetch,
    maxRetries: 2,
  });

  // Safe GET retries on 503 and succeeds on attempt 2
  const net = await orbit.network.getInfo();
  assert.equal(net.protocolVersion, 30);
  assert.equal(getCalls, 2);

  // Financial mutation NEVER retries, forwards Idempotency-Key, and redacts Stellar secret from error
  await assert.rejects(
    () =>
      orbit.agents.register(
        {
          agentIdHex: '11'.repeat(32),
          ownerPublicKey: 'GCSF26HUKYEZQDJIQPLUTONXUOGCU2QXCTD3VBQPQLIPTAJOJDXLUHG3',
          keyCommitmentHex: '22'.repeat(32),
          metadataUri: 'https://orbit-trust.io/a.json',
          metadataHashHex: '33'.repeat(32),
        },
        'idem-key-123'
      ),
    (err: unknown) => {
      assert.ok(err instanceof AuthenticationError);
      assert.ok(!err.message.includes('SAAAAA'), 'Secret key must be redacted');
      assert.ok(err.message.includes('[REDACTED]'));
      return true;
    }
  );
  assert.equal(postCalls, 1);
  assert.equal(seenIdempotencyKey, 'idem-key-123');

  // 404 maps to NotFoundError
  await assert.rejects(() => orbit.receipts.get('missing'), NotFoundError);

  // 402 maps to PaymentError
  await assert.rejects(() => orbit.http.request('/paid'), PaymentError);
});

test('SDK surfaces SettlementUnknownError when a financial mutation times out', async () => {
  const slowFetch: typeof fetch = async (_input, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        const err = new Error('Aborted');
        err.name = 'AbortError';
        reject(err);
      });
    });

  const orbit = new OrbitTrust({
    baseUrl: 'http://127.0.0.1:4000/api/v1',
    timeoutMs: 30,
    fetchImpl: slowFetch,
  });

  await assert.rejects(() => orbit.agreements.fund('00000000-0000-0000-0000-000000000001'), SettlementUnknownError);
});

test('SDK retries safe GET on cold-start HTML 503, never retries POST HTML, and exposes agentRuntime evidence', async () => {
  let getAttempts = 0;
  let postAttempts = 0;

  const coldStartFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    if (url.endsWith('/agent-runtime/demo-evidence') && method === 'GET') {
      getAttempts++;
      if (getAttempts === 1) {
        return new Response('<html><body>Service waking up</body></html>', {
          status: 503,
          headers: { 'content-type': 'text/html' },
        });
      }
      return new Response(
        JSON.stringify({ ok: true, available: true, data: { network: 'testnet', buyer: { name: 'ResearchBot' } } }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    if (url.endsWith('/agents') && method === 'POST') {
      postAttempts++;
      return new Response('<html><body>Bad Gateway</body></html>', {
        status: 502,
        headers: { 'content-type': 'text/html' },
      });
    }
    return new Response(JSON.stringify({ ok: true, data: null }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };

  const orbit = new OrbitTrust({
    baseUrl: 'http://127.0.0.1:4000/api/v1',
    fetchImpl: coldStartFetch,
    maxRetries: 2,
    retryDelayMs: 5,
  });

  const evidence = await orbit.agentRuntime.getDemoEvidence();
  assert.equal((evidence?.buyer as { name?: string })?.name, 'ResearchBot');
  assert.equal(getAttempts, 2);

  await assert.rejects(
    () =>
      orbit.agents.register({
        agentIdHex: '11'.repeat(32),
        ownerPublicKey: 'GCSF26HUKYEZQDJIQPLUTONXUOGCU2QXCTD3VBQPQLIPTAJOJDXLUHG3',
        keyCommitmentHex: '22'.repeat(32),
        metadataUri: 'https://orbit-trust.io/a.json',
        metadataHashHex: '33'.repeat(32),
      }),
    (err: unknown) => err instanceof Error && 'code' in err && (err as { code: string }).code === 'INVALID_JSON_RESPONSE'
  );
  assert.equal(postAttempts, 1);

  const judgeClient = createOrbitTrustFromEnv({
    ORBIT_TRUST_API_URL: 'https://api.orbit-trust.xyz/api/v1',
    ORBIT_JUDGE_MODE: '1',
  });
  assert.equal(judgeClient.http.baseUrl, 'https://api.orbit-trust.xyz/api/v1');
});
