import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { OrbitTrust } from '../../packages/sdk/dist/index.js';

function walkSourceFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walkSourceFiles(full));
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
  }
  return out;
}

const encTopic = (name) => Buffer.from(name, 'utf8').toString('base64');

async function loadVerifierModule() {
  const ts = await import('typescript');
  const verifierSrc = readFileSync('apps/dashboard/src/lib/chain-verifier.ts', 'utf8').replace(
    "import { scValToNative, xdr } from '@stellar/stellar-sdk';",
    "const scValToNative = (v) => v; const xdr = { ScVal: { fromXDR: (s) => Buffer.from(s, 'base64').toString('utf8') } };"
  );
  const transpiled = ts.default.transpileModule(verifierSrc, {
    compilerOptions: { module: ts.default.ModuleKind.ESNext, target: ts.default.ScriptTarget.ES2022 },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(transpiled).toString('base64')}`);
}

const verifierMod = await loadVerifierModule();
const {
  runChainVerification,
  createCachedChainVerifier,
  ORBIT_CONTRACT_MAP,
  EXPECTED_TESTNET_PASSPHRASE,
  EMPTY_STATE_MESSAGES,
  FLAGSHIP_HISTORICAL_TXS,
  parseValidCounterValue,
} = verifierMod;

const AGENT_REGISTRY_ID = Object.entries(ORBIT_CONTRACT_MAP).find(([, n]) => n === 'AgentRegistry')[0];
const TRUST_ESCROW_ID = Object.entries(ORBIT_CONTRACT_MAP).find(([, n]) => n === 'TrustEscrow')[0];
const PROOF_VERIFIER_ID = Object.entries(ORBIT_CONTRACT_MAP).find(([, n]) => n === 'ProofVerifier')[0];

const BASE_HEALTH = {
  status: 'healthy',
  latestLedger: 6486000,
  oldestLedger: 6365041,
  ledgerRetentionWindow: 120960,
};
const BASE_NET = {
  protocolVersion: 30,
  passphrase: EXPECTED_TESTNET_PASSPHRASE,
};
const BASE_COUNTS = async () => ({
  latestLedger: 6486000,
  agentCount: 9,
  agreementCount: 11,
  verificationCount: 6,
});
const HEALTHY_API = async (url) => {
  if (url.endsWith('/ready')) return { json: { database: 'connected', network: 'testnet' }, latencyMs: 12 };
  if (url.endsWith('/contracts')) return { json: { data: { contracts: { a: '1', b: '2', c: '3', d: '4', e: '5' } } }, latencyMs: 10 };
  if (url.endsWith('/indexer/status')) return { json: { data: { totalIndexedEvents: 47 } }, latencyMs: 10 };
  return { json: { data: { totalVerifiedRecords: 3 } }, latencyMs: 10 };
};
const FAILING_API = async () => {
  throw new Error('API unreachable');
};

/**
 * Enforces real Stellar RPC getEvents boundary semantics:
 * startLedger is inclusive, endLedger is exclusive, and cursor pagination
 * must omit both startLedger and endLedger.
 */
function filterEventsByRpcRange(events, params) {
  if (params?.pagination?.cursor) {
    assert.equal(params.startLedger, undefined, 'cursor request must omit startLedger');
    assert.equal(params.endLedger, undefined, 'cursor request must omit endLedger');
    return events;
  }
  assert.equal(typeof params.startLedger, 'number', 'range request requires startLedger');
  assert.equal(typeof params.endLedger, 'number', 'range request requires endLedger');
  assert.equal(params.endLedger > params.startLedger, true, 'exclusive endLedger must exceed startLedger');
  return events.filter((ev) => ev.ledger >= params.startLedger && ev.ledger < params.endLedger);
}

// ---------- Workstream 1: Frictionless Judge Onboarding ----------
test('SpotlightTour is strictly user-triggered (no auto-launch) and accessible', () => {
  const src = readFileSync('apps/dashboard/src/components/guide/SpotlightTour.tsx', 'utf8');
  assert.equal(src.includes('orbit:open-tour'), true);
  assert.equal(src.includes('window.setTimeout'), true);
  assert.equal(src.includes("if (firstEl) {\n        setActive(true);"), false);
  assert.equal(src.includes("e.key === 'Escape'"), true);
  assert.equal(src.includes("e.key === 'ArrowRight'"), true);
  assert.equal(src.includes("e.key === 'ArrowLeft'"), true);
  assert.equal(src.includes('prefers-reduced-motion'), true);
  assert.equal(src.includes('catch {'), true);
  assert.equal(src.includes('Finish'), true);
  assert.equal(src.includes('Skip'), true);
  assert.equal(src.includes('Back'), true);
  assert.equal(src.includes('Next'), true);
});

test('Hero provides Explore Demo Without Wallet, Connect Wallet, Verify On-Chain, and optional tour trigger', () => {
  const hero = readFileSync('apps/dashboard/src/components/interactive/HeroJudgeActions.tsx', 'utf8');
  const page = readFileSync('apps/dashboard/src/app/page.tsx', 'utf8');
  assert.equal(hero.includes('Explore Demo Without Wallet'), true);
  assert.equal(hero.includes('href="#agent-walkthrough"'), true);
  assert.equal(hero.includes('Connect Wallet'), true);
  assert.equal(hero.includes('Verify On-Chain'), true);
  assert.equal(hero.includes('href="#live-verifier"'), true);
  assert.equal(hero.includes('Take a Guided Tour'), true);
  assert.equal(page.includes('No wallet required to explore.'), true);
  assert.equal(page.includes('<HeroJudgeActions />'), true);
});

test('Guest navigation preserves mobile drawer access to all public routes without wallet gate', () => {
  const appFrame = readFileSync('apps/dashboard/src/components/layout/AppFrame.tsx', 'utf8');
  const nav = readFileSync('apps/dashboard/src/components/layout/NavLinks.tsx', 'utf8');
  assert.equal(appFrame.includes('{hasWallet ? <MobileBottomNav /> : null}'), true);
  assert.equal(nav.includes('Take a Guided Tour'), true);
  assert.equal(nav.includes("href: '/defi'"), true);
  assert.equal(nav.includes("href: '/developers'"), true);
  assert.equal(nav.includes("href: '/agreements'"), true);
});

// ---------- Workstream 2: Production-Ready Developer Portal ----------
test('Developer Portal quickstart uses public HTTPS API, no localhost in primary snippet, and no undefined identifiers', () => {
  const dev = readFileSync('apps/dashboard/src/components/developers/DeveloperQuickstart.tsx', 'utf8');
  const page = readFileSync('apps/dashboard/src/app/developers/page.tsx', 'utf8');
  assert.equal(dev.includes("const PUBLIC_API_V1 = 'https://api.orbit-trust.xyz/api/v1';"), true);
  assert.equal(dev.includes('orbit.network.getInfo()'), true);
  assert.equal(dev.includes('orbit.network.getContracts()'), true);
  assert.equal(dev.includes('agentIdHex'), false);
  assert.equal(dev.includes('not yet published'), true);
  assert.equal(dev.includes('Copy Code'), true);
  assert.equal(dev.includes('Copy unavailable'), true);
  assert.equal(dev.includes('Public Testnet API'), true);
  assert.equal(dev.includes('Local Development'), true);
  assert.equal(page.includes('@orbit-trust/sdk@0.8.0-rc.1'), true);
  assert.equal(page.includes('<DeveloperQuickstart />'), true);
});

test('OrbitTrust SDK executes read-only network & contracts calls cleanly and handles API outages', async () => {
  const mockFetch = async (url) => {
    if (String(url).endsWith('/network')) {
      return new Response(JSON.stringify({ ok: true, data: { network: 'testnet', protocolVersion: 30, latestLedger: 6486000 } }), { status: 200 });
    }
    if (String(url).endsWith('/contracts')) {
      return new Response(JSON.stringify({ ok: true, data: { contracts: { agentRegistry: AGENT_REGISTRY_ID } } }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: false, error: { code: 'UNAVAILABLE', message: 'API offline' } }), { status: 503 });
  };

  const orbit = new OrbitTrust({
    baseUrl: 'https://api.orbit-trust.xyz/api/v1',
    network: 'stellar:testnet',
    fetchImpl: mockFetch,
    maxRetries: 0,
  });
  const net = await orbit.network.getInfo();
  const contracts = await orbit.network.getContracts();
  assert.equal(net.protocolVersion, 30);
  assert.equal(contracts.contracts.agentRegistry, AGENT_REGISTRY_ID);
  await assert.rejects(() => orbit.health.check());
});

// ---------- Workstream 3: Testnet Funding & Financial Clarity ----------
test('Dashboard source contains no misleading free-XLM claims or hardcoded fallback balances', () => {
  const files = walkSourceFiles('apps/dashboard/src');
  const forbidden = [
    /10,000\s+free\s+XLM/i,
    /10000\s+free\s+XLM/i,
    /free\s+(?:Stellar\s+)?Testnet\s+XLM/i,
    /free\s+Friendbot\s+XLM/i,
    /free\s+funds/i,
    /free\s+tokens/i,
    /'10000\.0000000'/,
    /1-Click\s+Testnet\s+Wallet/i,
  ];
  const violations = [];
  for (const file of files) {
    const content = readFileSync(file, 'utf8');
    for (const re of forbidden) {
      if (re.test(content)) violations.push(`${file} matched ${re}`);
    }
  }
  assert.deepEqual(violations, []);
});

test('Wallet components expose Testnet Demo Wallet disclosure and Balance unavailable fallback', () => {
  const modal = readFileSync('apps/dashboard/src/components/wallet/WalletSelectorModal.tsx', 'utf8');
  const bar = readFileSync('apps/dashboard/src/components/wallet/WalletBar.tsx', 'utf8');
  const ctx = readFileSync('apps/dashboard/src/components/wallet/WalletContext.tsx', 'utf8');
  const displayHelper = readFileSync('apps/dashboard/src/lib/wallet-display.ts', 'utf8');
  assert.equal(modal.includes('Create Testnet Demo Wallet'), true);
  assert.equal(modal.includes('No real-world monetary value'), true);
  assert.equal(modal.includes('display.xlmDisplay') && displayHelper.includes('Balance unavailable'), true);
  assert.equal(bar.includes('Balance unavailable'), true);
  assert.equal(ctx.includes('Test SDF Network ; September 2015'), true);
});

// ---------- Phase 14.5.2 — 25 Deterministic Executable Verification Tests ----------

test('01. Healthy Testnet RPC returns VERIFIED_LIVE and ok:true', async () => {
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    now: () => new Date('2026-12-28T12:00:00.000Z'),
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async (method) => {
      if (method === 'getHealth') return BASE_HEALTH;
      if (method === 'getNetwork') return BASE_NET;
      if (method === 'getEvents') return { events: [] };
      throw new Error(`Unexpected ${method}`);
    },
  });
  assert.equal(report.ok, true);
  assert.equal(report.degraded, false);
  assert.equal(report.stellarRpc.state, 'VERIFIED_LIVE');
  assert.equal(report.stellarRpc.status, 'healthy');
  assert.equal(report.stellarRpc.networkMatchesTestnet, true);
  assert.equal(report.verifiedAt, '2026-12-28T12:00:00.000Z');
});

test('02. Unhealthy RPC with matching Testnet identity returns NETWORK_UNHEALTHY and preserves tx provenance', async () => {
  const hash = 'a'.repeat(64);
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async (method, params) => {
      if (method === 'getHealth') return { ...BASE_HEALTH, status: 'unhealthy' };
      if (method === 'getNetwork') return BASE_NET;
      if (method === 'getEvents') {
        return {
          events: [
            {
              type: 'contract',
              contractId: PROOF_VERIFIER_ID,
              ledger: 6485990,
              txHash: hash,
              topic: [encTopic('proof_verified')],
              ledgerClosedAt: '2026-12-28T11:59:00Z',
            },
          ],
        };
      }
      if (method === 'getTransaction' && params.hash === hash) {
        return { status: 'SUCCESS', ledger: 6485990, txHash: hash };
      }
      return {};
    },
  });
  assert.equal(report.ok, false);
  assert.equal(report.degraded, true);
  assert.equal(report.stellarRpc.state, 'NETWORK_UNHEALTHY');
  assert.equal(report.stellarRpc.status, 'unhealthy');
  assert.equal(report.stellarRpc.networkMatchesTestnet, true);
  assert.equal(report.recentActivity.length, 1);
  assert.equal(report.recentActivity[0].verificationState, 'VERIFIED_LIVE');
  assert.equal(report.recentActivity[0].rpcHealthAtCheck, 'unhealthy');
});

test('03. Incorrect network passphrase returns NETWORK_MISMATCH and refuses downstream reads', async () => {
  let eventsCalled = false;
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: FAILING_API,
    rpcCall: async (method) => {
      if (method === 'getHealth') return BASE_HEALTH;
      if (method === 'getNetwork') return { protocolVersion: 30, passphrase: 'Public Global Stellar Network ; September 2015' };
      if (method === 'getEvents') eventsCalled = true;
      return {};
    },
  });
  assert.equal(report.ok, false);
  assert.equal(report.stellarRpc.state, 'NETWORK_MISMATCH');
  assert.equal(eventsCalled, false);
  assert.equal(report.recentActivity.length, 0);
  assert.equal(report.contractState.state, 'NETWORK_MISMATCH');
  assert.equal(report.historicalMilestones.every((m) => m.verificationState === 'NETWORK_MISMATCH'), true);
});

test('04. Missing health status classifies as UNVERIFIED (malformed)', async () => {
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async (method) => {
      if (method === 'getHealth') return { latestLedger: 6486000, oldestLedger: 6365041, ledgerRetentionWindow: 120960 };
      if (method === 'getNetwork') return BASE_NET;
      return {};
    },
  });
  assert.equal(report.ok, false);
  assert.equal(report.stellarRpc.state, 'UNVERIFIED');
  assert.equal(report.stellarRpc.status, 'MISSING');
  assert.match(report.stellarRpc.error ?? '', /missing health status/i);
});

test('05. Invalid ledger boundaries classify as UNVERIFIED', async () => {
  const inverted = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async (method) => {
      if (method === 'getHealth') return { status: 'healthy', latestLedger: 6400000, oldestLedger: 6486000, ledgerRetentionWindow: 120960 };
      if (method === 'getNetwork') return BASE_NET;
      return {};
    },
  });
  assert.equal(inverted.ok, false);
  assert.equal(inverted.stellarRpc.state, 'UNVERIFIED');
  assert.match(inverted.stellarRpc.error ?? '', /oldest ledger exceeds latest ledger/i);

  const inconsistent = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async (method) => {
      if (method === 'getHealth') return { status: 'healthy', latestLedger: 6486000, oldestLedger: 6000000, ledgerRetentionWindow: 1000 };
      if (method === 'getNetwork') return BASE_NET;
      return {};
    },
  });
  assert.equal(inconsistent.stellarRpc.state, 'UNVERIFIED');
  assert.match(inconsistent.stellarRpc.error ?? '', /retention window/i);
});

test('06. RPC timeout classifies as NETWORK_UNAVAILABLE', async () => {
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async () => {
      const err = new Error('The operation was aborted due to timeout');
      err.name = 'TimeoutError';
      throw err;
    },
  });
  assert.equal(report.ok, false);
  assert.equal(report.stellarRpc.reachable, false);
  assert.equal(report.stellarRpc.state, 'NETWORK_UNAVAILABLE');
  assert.equal(report.recentActivityMeta.emptyStateMessage, EMPTY_STATE_MESSAGES.RPC_UNAVAILABLE);
});

test('07. Successful correlated transaction returns VERIFIED_LIVE with matching ledger and hash', async () => {
  const hash = 'b'.repeat(64);
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async (method, params) => {
      if (method === 'getHealth') return BASE_HEALTH;
      if (method === 'getNetwork') return BASE_NET;
      if (method === 'getEvents') {
        return {
          events: [
            {
              type: 'contract',
              contractId: TRUST_ESCROW_ID,
              ledger: 6485995,
              txHash: hash.toUpperCase(),
              inSuccessfulContractCall: true,
              topic: [encTopic('payment_released')],
              ledgerClosedAt: '2026-12-28T11:59:30Z',
            },
          ],
        };
      }
      if (method === 'getTransaction') {
        assert.equal(params.hash, hash);
        return { status: 'SUCCESS', ledger: 6485995, txHash: hash };
      }
      return {};
    },
  });
  assert.equal(report.recentActivity.length, 1);
  assert.equal(report.recentActivity[0].verificationState, 'VERIFIED_LIVE');
  assert.equal(report.recentActivity[0].txHash, hash);
  assert.equal(report.recentActivity[0].eventLedger, 6485995);
  assert.equal(report.recentActivity[0].verifiedLedger, 6485995);
  assert.equal(report.recentActivity[0].ledger, 6485995);
  assert.equal(report.recentActivity[0].operationType, 'Escrow Payment Released');
});

test('08. Successful transaction with incorrect ledger classifies as LEDGER_MISMATCH', async () => {
  const hash = 'c'.repeat(64);
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async (method) => {
      if (method === 'getHealth') return BASE_HEALTH;
      if (method === 'getNetwork') return BASE_NET;
      if (method === 'getEvents') {
        return {
          events: [
            {
              type: 'contract',
              contractId: TRUST_ESCROW_ID,
              ledger: 6485990,
              txHash: hash,
              topic: [encTopic('escrow_funded')],
            },
          ],
        };
      }
      if (method === 'getTransaction') {
        return { status: 'SUCCESS', ledger: 6485999, txHash: hash };
      }
      return {};
    },
  });
  assert.equal(report.degraded, true);
  assert.equal(report.recentActivity.length, 1);
  assert.equal(report.recentActivity[0].verificationState, 'LEDGER_MISMATCH');
  assert.equal(report.recentActivity[0].eventLedger, 6485990);
  assert.equal(report.recentActivity[0].verifiedLedger, 6485999);
  assert.equal(report.recentActivity[0].ledger, null);
  assert.match(report.recentActivity[0].diagnostic ?? '', /6485990.*6485999/);
});

test('09. Invalid transaction hash is rejected during discovery', async () => {
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async (method, params) => {
      if (method === 'getHealth') return BASE_HEALTH;
      if (method === 'getNetwork') return BASE_NET;
      if (method === 'getEvents') {
        const chunkEvents = [
          { type: 'contract', contractId: AGENT_REGISTRY_ID, ledger: 6485990, txHash: 'not-a-hex-hash', topic: [encTopic('agent_registered')] },
          { type: 'contract', contractId: AGENT_REGISTRY_ID, ledger: 6485990, txHash: 'z'.repeat(64), topic: [encTopic('agent_registered')] },
        ];
        return { events: filterEventsByRpcRange(chunkEvents, params) };
      }
      return {};
    },
  });
  assert.equal(report.recentActivity.length, 0);
  assert.equal(report.recentActivityMeta.rejectedEventsCount, 2);
});

test('10. Unrecognized contract and spoofed/diagnostic topics are rejected', async () => {
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async (method, params) => {
      if (method === 'getHealth') return BASE_HEALTH;
      if (method === 'getNetwork') return BASE_NET;
      if (method === 'getEvents') {
        const chunkEvents = [
          { type: 'contract', contractId: 'CUNRELATEDCONTRACT123', ledger: 6485995, txHash: '1'.repeat(64), topic: [encTopic('agent_registered')] },
          { type: 'diagnostic', contractId: AGENT_REGISTRY_ID, ledger: 6485994, txHash: '2'.repeat(64), topic: [encTopic('agent_registered')] },
          { type: 'contract', contractId: AGENT_REGISTRY_ID, ledger: 6485993, txHash: '3'.repeat(64), topic: [encTopic('fn_call')] },
          { type: 'contract', contractId: AGENT_REGISTRY_ID, ledger: 6485992, txHash: '4'.repeat(64), topic: [encTopic('proof_verified')] }, // wrong contract topic
        ];
        return { events: filterEventsByRpcRange(chunkEvents, params) };
      }
      return {};
    },
  });
  assert.equal(report.recentActivity.length, 0);
  assert.equal(report.recentActivityMeta.rejectedEventsCount, 4);
});

test('11. Failed contract execution event and FAILED tx lookup are handled strictly', async () => {
  const okHash = '5'.repeat(64);
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async (method, params) => {
      if (method === 'getHealth') return BASE_HEALTH;
      if (method === 'getNetwork') return BASE_NET;
      if (method === 'getEvents') {
        const chunkEvents = [
          { type: 'contract', contractId: TRUST_ESCROW_ID, ledger: 6485995, txHash: '6'.repeat(64), inSuccessfulContractCall: false, topic: [encTopic('escrow_funded')] },
          { type: 'contract', contractId: TRUST_ESCROW_ID, ledger: 6485994, txHash: okHash, inSuccessfulContractCall: true, topic: [encTopic('escrow_funded')] },
        ];
        return { events: filterEventsByRpcRange(chunkEvents, params) };
      }
      if (method === 'getTransaction' && params.hash === okHash) {
        return { status: 'FAILED', ledger: 6485994 };
      }
      return {};
    },
  });
  assert.equal(report.recentActivityMeta.rejectedEventsCount, 1);
  assert.equal(report.recentActivity.length, 1);
  assert.equal(report.recentActivity[0].verificationState, 'FAILED');
  assert.equal(report.degraded, true);
});

test('12. Duplicate events for the same txHash are deduplicated and counted', async () => {
  const hash = '7'.repeat(64);
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async (method, params) => {
      if (method === 'getHealth') return BASE_HEALTH;
      if (method === 'getNetwork') return BASE_NET;
      if (method === 'getEvents') {
        const chunkEvents = [
          { type: 'contract', contractId: TRUST_ESCROW_ID, ledger: 6485990, txHash: hash, topic: [encTopic('escrow_funded')] },
          { type: 'contract', contractId: TRUST_ESCROW_ID, ledger: 6485990, txHash: hash, topic: [encTopic('execution_started')] },
          { type: 'contract', contractId: TRUST_ESCROW_ID, ledger: 6485990, txHash: hash.toUpperCase(), topic: [encTopic('payment_released')] },
        ];
        return { events: filterEventsByRpcRange(chunkEvents, params) };
      }
      if (method === 'getTransaction') return { status: 'SUCCESS', ledger: 6485990 };
      return {};
    },
  });
  assert.equal(report.recentActivity.length, 1);
  assert.equal(report.recentActivityMeta.duplicateEventsSkipped, 2);
  assert.equal(report.recentActivityMeta.uniqueTransactionsDiscovered, 1);
});

test('13. Partial pagination sets paginationTruncated and incomplete discovery message', async () => {
  const seenParams = [];
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    discovery: { chunkLedgerSpan: 1000, maxChunks: 1, pageLimit: 2, maxPagesPerChunk: 2, maxTotalPages: 2, maxResults: 6 },
    rpcCall: async (method, params) => {
      if (method === 'getHealth') return BASE_HEALTH;
      if (method === 'getNetwork') return BASE_NET;
      if (method === 'getEvents') {
        seenParams.push(params);
        if (!params.pagination.cursor) {
          return {
            cursor: 'cursor-1',
            events: [
              { type: 'contract', contractId: TRUST_ESCROW_ID, ledger: 6485991, txHash: '8'.repeat(64), topic: [encTopic('escrow_funded')] },
              { type: 'contract', contractId: TRUST_ESCROW_ID, ledger: 6485992, txHash: '9'.repeat(64), topic: [encTopic('execution_started')] },
            ],
          };
        }
        return {
          cursor: 'cursor-2',
          events: [
            { type: 'contract', contractId: TRUST_ESCROW_ID, ledger: 6485993, txHash: 'd'.repeat(64), topic: [encTopic('evidence_submitted')] },
            { type: 'contract', contractId: TRUST_ESCROW_ID, ledger: 6485994, txHash: 'e'.repeat(64), topic: [encTopic('delivery_approved')] },
          ],
        };
      }
      if (method === 'getTransaction') {
        const map = { ['8'.repeat(64)]: 6485991, ['9'.repeat(64)]: 6485992, ['d'.repeat(64)]: 6485993, ['e'.repeat(64)]: 6485994 };
        return { status: 'SUCCESS', ledger: map[params.hash] };
      }
      return {};
    },
  });
  assert.equal(seenParams.length, 2);
  assert.equal(seenParams[1].startLedger, undefined);
  assert.equal(seenParams[1].pagination.cursor, 'cursor-1');
  assert.equal(report.recentActivityMeta.paginationTruncated, true);
  assert.equal(report.recentActivityMeta.coveredFullRetentionWindow, false);
  assert.equal(report.recentActivity.length, 4);
  // Strictly newest-first ordering
  assert.deepEqual(report.recentActivity.map((r) => r.ledger), [6485994, 6485993, 6485992, 6485991]);
  assert.equal(report.degraded, true);
});

test('14. Limited ledger scan with zero matches reports accurate bounded empty message', async () => {
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async (method) => {
      if (method === 'getHealth') return BASE_HEALTH; // 120,960 retention
      if (method === 'getNetwork') return BASE_NET;
      if (method === 'getEvents') return { events: [] };
      return {};
    },
  });
  assert.equal(report.recentActivity.length, 0);
  assert.equal(report.recentActivityMeta.completed, true);
  assert.equal(report.recentActivityMeta.coveredFullRetentionWindow, false);
  assert.equal(report.recentActivityMeta.ledgersScanned, 40_000);
  assert.equal(report.recentActivityMeta.emptyStateKind, 'BOUNDED_NO_MATCH');
  assert.equal(report.recentActivityMeta.emptyStateMessage, EMPTY_STATE_MESSAGES.BOUNDED_NO_MATCH);
});

test('15. Failed discovery with zero results reports incomplete message and error detail', async () => {
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async (method) => {
      if (method === 'getHealth') return BASE_HEALTH;
      if (method === 'getNetwork') return BASE_NET;
      if (method === 'getEvents') throw new Error('HTTP 429 rate limit exceeded');
      return {};
    },
  });
  assert.equal(report.recentActivity.length, 0);
  assert.equal(report.recentActivityMeta.completed, false);
  assert.equal(report.recentActivityMeta.emptyStateKind, 'DISCOVERY_INCOMPLETE');
  assert.equal(report.recentActivityMeta.emptyStateMessage, EMPTY_STATE_MESSAGES.DISCOVERY_INCOMPLETE);
  assert.match(report.recentActivityError ?? '', /429/);
  assert.equal(report.degraded, true);
});

test('16. Complete contract-state verification (3 of 3) sets VERIFIED_CONTRACT_STATE', async () => {
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async (method) => (method === 'getHealth' ? BASE_HEALTH : method === 'getNetwork' ? BASE_NET : { events: [] }),
  });
  assert.equal(report.contractState.state, 'VERIFIED_CONTRACT_STATE');
  assert.equal(report.contractState.verifiedCount, 3);
  assert.equal(report.contractState.summary, '3 of 3 contract states independently verified.');
  assert.equal(report.contractState.contracts.every((c) => c.state === 'VERIFIED_CONTRACT_STATE'), true);
});

test('17. One successful contract-state counter sets PARTIALLY_VERIFIED (1 of 3)', async () => {
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: async () => ({ latestLedger: 6486000, agentCount: 9, agreementCount: null, verificationCount: NaN }),
    fetchJson: HEALTHY_API,
    rpcCall: async (method) => (method === 'getHealth' ? BASE_HEALTH : method === 'getNetwork' ? BASE_NET : { events: [] }),
  });
  assert.equal(report.contractState.state, 'PARTIALLY_VERIFIED');
  assert.equal(report.contractState.verifiedCount, 1);
  assert.equal(report.contractState.summary, '1 of 3 contract states independently verified.');
  assert.equal(report.contractState.agentCount, 9);
  assert.equal(report.contractState.agreementCount, null);
  assert.equal(report.contractState.verificationCount, null);
  assert.equal(report.degraded, true);
});

test('18. Two successful contract-state counters set PARTIALLY_VERIFIED (2 of 3)', async () => {
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: async () => ({ latestLedger: 6486000, agentCount: 9, agreementCount: 11, verificationCount: -3 }),
    fetchJson: HEALTHY_API,
    rpcCall: async (method) => (method === 'getHealth' ? BASE_HEALTH : method === 'getNetwork' ? BASE_NET : { events: [] }),
  });
  assert.equal(report.contractState.state, 'PARTIALLY_VERIFIED');
  assert.equal(report.contractState.verifiedCount, 2);
  assert.equal(report.contractState.summary, '2 of 3 contract states independently verified.');
  assert.equal(report.contractState.verificationCount, null);
  assert.equal(report.contractState.contracts[2].state, 'LOOKUP_ERROR');
});

test('19. All counters unavailable sets LOOKUP_ERROR (0 of 3)', async () => {
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: async () => ({ latestLedger: 6486000, agentCount: null, agreementCount: undefined, verificationCount: 1.5 }),
    fetchJson: HEALTHY_API,
    rpcCall: async (method) => (method === 'getHealth' ? BASE_HEALTH : method === 'getNetwork' ? BASE_NET : { events: [] }),
  });
  assert.equal(report.contractState.state, 'LOOKUP_ERROR');
  assert.equal(report.contractState.verifiedCount, 0);
  assert.equal(report.contractState.summary, '0 of 3 contract states verified.');
  assert.equal(report.contractState.contracts.every((c) => c.count === null && c.state === 'LOOKUP_ERROR'), true);
});

test('20. Legitimate zero counters are verified as 0 (not unavailable)', async () => {
  assert.equal(parseValidCounterValue(0), 0);
  assert.equal(parseValidCounterValue('0'), 0);
  assert.equal(parseValidCounterValue(0n), 0);
  assert.equal(parseValidCounterValue(null), null);
  assert.equal(parseValidCounterValue(''), null);
  assert.equal(parseValidCounterValue(-1), null);
  assert.equal(parseValidCounterValue(2.5), null);

  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: async () => ({ latestLedger: 6486000, agentCount: 0, agreementCount: 0, verificationCount: 0 }),
    fetchJson: HEALTHY_API,
    rpcCall: async (method) => (method === 'getHealth' ? BASE_HEALTH : method === 'getNetwork' ? BASE_NET : { events: [] }),
  });
  assert.equal(report.contractState.state, 'VERIFIED_CONTRACT_STATE');
  assert.equal(report.contractState.verifiedCount, 3);
  assert.equal(report.contractState.agentCount, 0);
  assert.equal(report.contractState.agreementCount, 0);
  assert.equal(report.contractState.verificationCount, 0);
});

test('21. Historical ledger mismatch preserves original historicalLedger and flags LEDGER_MISMATCH', async () => {
  const m0 = FLAGSHIP_HISTORICAL_TXS[0];
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async (method, params) => {
      if (method === 'getHealth') return { status: 'healthy', latestLedger: 6486000, oldestLedger: 6200000, ledgerRetentionWindow: 286000 };
      if (method === 'getNetwork') return BASE_NET;
      if (method === 'getEvents') return { events: [] };
      if (method === 'getTransaction') {
        if (params.hash === m0.hash) return { status: 'SUCCESS', ledger: 6299999, txHash: m0.hash };
        return { status: 'NOT_FOUND' };
      }
      return {};
    },
  });
  const res0 = report.historicalMilestones[0];
  assert.equal(res0.verificationState, 'LEDGER_MISMATCH');
  assert.equal(res0.historicalLedger, m0.historicalLedger);
  assert.equal(res0.expectedLedger, m0.historicalLedger);
  assert.equal(res0.verifiedLedger, 6299999);
  assert.equal(res0.ledger, null);
  assert.match(res0.diagnostic ?? '', /6278648.*6299999/);
  assert.equal(report.degraded, true);
});

test('22. Historical archived transaction outside retention window returns ARCHIVED_OUTSIDE_RPC_WINDOW', async () => {
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async (method) => {
      if (method === 'getHealth') return BASE_HEALTH;
      if (method === 'getNetwork') return BASE_NET;
      if (method === 'getEvents') return { events: [] };
      return {};
    },
  });
  assert.equal(report.historicalMilestones.length, 6);
  assert.equal(report.historicalMilestones.every((m) => m.verificationState === 'ARCHIVED_OUTSIDE_RPC_WINDOW'), true);
  assert.equal(report.historicalMilestones.every((m) => m.verifiedLedger === null && m.ledger === null), true);
});

test('23. API unavailable with healthy RPC keeps ok:true, stellarRpc:VERIFIED_LIVE, degraded:true', async () => {
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: FAILING_API,
    rpcCall: async (method) => (method === 'getHealth' ? BASE_HEALTH : method === 'getNetwork' ? BASE_NET : { events: [] }),
  });
  assert.equal(report.ok, true);
  assert.equal(report.degraded, true);
  assert.equal(report.stellarRpc.state, 'VERIFIED_LIVE');
  assert.equal(report.apiStack.reachable, false);
});

test('24. RPC unavailable with healthy API keeps ok:false, apiStack:reachable', async () => {
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async () => { throw new Error('RPC offline'); },
  });
  assert.equal(report.ok, false);
  assert.equal(report.degraded, true);
  assert.equal(report.stellarRpc.state, 'NETWORK_UNAVAILABLE');
  assert.equal(report.apiStack.reachable, true);
  assert.equal(report.apiStack.database, 'connected');
});

test('25. Cache freshness, TTL expiry, cooldown throttling, and manual refresh work deterministically', async () => {
  let clock = 1_700_000_000_000;
  let calls = 0;
  const getReport = createCachedChainVerifier(
    () => {
      calls += 1;
      const snapshotLedger = 6486000 + calls;
      return {
        apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
        now: () => new Date(clock),
        readContractState: BASE_COUNTS,
        fetchJson: HEALTHY_API,
        rpcCall: async (method) => {
          if (method === 'getHealth') return { ...BASE_HEALTH, latestLedger: snapshotLedger };
          if (method === 'getNetwork') return BASE_NET;
          if (method === 'getEvents') return { events: [] };
          return {};
        },
      };
    },
    { ttlMs: 15_000, forceCooldownMs: 3_000, nowMs: () => clock }
  );

  // Initial fetch
  const r1 = await getReport(false);
  assert.equal(calls, 1);
  assert.equal(r1.cache.cached, false);
  assert.equal(r1.stellarRpc.latestLedger, 6486001);

  // Within TTL -> cached hit, preserves verifiedAt
  clock += 2_000;
  const r2 = await getReport(false);
  assert.equal(calls, 1);
  assert.equal(r2.cache.cached, true);
  assert.equal(r2.cache.ageMs, 2_000);
  assert.equal(r2.verifiedAt, r1.verifiedAt);

  // Manual force refresh within cooldown -> throttled cached hit
  const r3 = await getReport(true);
  assert.equal(calls, 1);
  assert.equal(r3.cache.cached, true);
  assert.equal(r3.cache.throttledForceRefresh, true);

  // Manual force refresh after cooldown -> fresh fetch
  clock += 2_000; // age 4s > 3s cooldown
  const r4 = await getReport(true);
  assert.equal(calls, 2);
  assert.equal(r4.cache.cached, false);
  assert.equal(r4.cache.forcedRefresh, true);
  assert.equal(r4.stellarRpc.latestLedger, 6486002);

  // Wait past TTL -> fresh automatic fetch
  clock += 16_000;
  const r5 = await getReport(false);
  assert.equal(calls, 3);
  assert.equal(r5.cache.cached, false);
  assert.equal(r5.stellarRpc.latestLedger, 6486003);

  // Slow async run (> cooldown) must start cooldown upon completion, not start
  let slowClock = 2_000_000_000_000;
  let slowCalls = 0;
  const getSlow = createCachedChainVerifier(
    () => {
      slowCalls += 1;
      return {
        apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
        now: () => new Date(slowClock),
        readContractState: BASE_COUNTS,
        fetchJson: HEALTHY_API,
        rpcCall: async (method) => {
          if (method === 'getHealth') {
            slowClock += 4_500; // simulate 4.5s RPC fetch
            return BASE_HEALTH;
          }
          if (method === 'getNetwork') return BASE_NET;
          if (method === 'getEvents') return { events: [] };
          return {};
        },
      };
    },
    { ttlMs: 15_000, forceCooldownMs: 3_000, nowMs: () => slowClock }
  );
  const s1 = await getSlow(true);
  assert.equal(slowCalls, 1);
  assert.equal(s1.cache.cached, false);
  const s2 = await getSlow(true); // immediately after completion
  assert.equal(slowCalls, 1);
  assert.equal(s2.cache.cached, true);
  assert.equal(s2.cache.throttledForceRefresh, true);
});

// ---------- Phase 14.5.4 — Exclusive Stellar RPC endLedger Boundary Tests ----------

test('26. Mandatory 4-event boundary fixture discovers latest and adjacent chunk boundary events once', async () => {
  const events = [
    { type: 'contract', contractId: TRUST_ESCROW_ID, ledger: 6486000, txHash: 'a'.repeat(64), topic: [encTopic('escrow_funded')] },
    { type: 'contract', contractId: TRUST_ESCROW_ID, ledger: 6485999, txHash: 'b'.repeat(64), topic: [encTopic('execution_started')] },
    { type: 'contract', contractId: TRUST_ESCROW_ID, ledger: 6476000, txHash: 'c'.repeat(64), topic: [encTopic('evidence_submitted')] },
    { type: 'contract', contractId: TRUST_ESCROW_ID, ledger: 6475999, txHash: 'd'.repeat(64), topic: [encTopic('delivery_approved')] },
  ];
  const calls = [];
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    discovery: { chunkLedgerSpan: 10000, maxChunks: 2, pageLimit: 50, maxPagesPerChunk: 2, maxTotalPages: 4, maxResults: 6 },
    rpcCall: async (method, params) => {
      if (method === 'getHealth') {
        return { status: 'healthy', latestLedger: 6486000, oldestLedger: 6365041, ledgerRetentionWindow: 120960 };
      }
      if (method === 'getNetwork') return BASE_NET;
      if (method === 'getEvents') {
        calls.push({ startLedger: params.startLedger, endLedger: params.endLedger });
        return { events: filterEventsByRpcRange(events, params) };
      }
      if (method === 'getTransaction') {
        const hit = events.find((e) => e.txHash === params.hash);
        return { status: 'SUCCESS', ledger: hit.ledger, txHash: hit.txHash };
      }
      return {};
    },
  });

  // Adjacent chunks cover [6476001..6486000] and [6466001..6476000] with exclusive upper bounds
  assert.deepEqual(calls, [
    { startLedger: 6476001, endLedger: 6486001 },
    { startLedger: 6466001, endLedger: 6476001 },
  ]);
  assert.deepEqual(
    report.recentActivity.map((r) => r.ledger),
    [6486000, 6485999, 6476000, 6475999]
  );
  assert.equal(report.recentActivity.every((r) => r.verificationState === 'VERIFIED_LIVE'), true);
  assert.equal(report.recentActivityMeta.uniqueTransactionsDiscovered, 4);
  assert.equal(report.recentActivityMeta.duplicateEventsSkipped, 0);
  assert.equal(report.recentActivityMeta.ledgersScanned, 20000);
  assert.equal(report.recentActivityMeta.coveredFullRetentionWindow, false);
});

test('27. Oldest available ledger event is discovered when bounded scan reaches oldestLedger', async () => {
  const oldestHash = 'e'.repeat(64);
  const events = [
    { type: 'contract', contractId: AGENT_REGISTRY_ID, ledger: 6365041, txHash: oldestHash, topic: [encTopic('agent_registered')] },
  ];
  const calls = [];
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    discovery: { chunkLedgerSpan: 1000, maxChunks: 3, pageLimit: 50, maxPagesPerChunk: 1, maxTotalPages: 3, maxResults: 6 },
    rpcCall: async (method, params) => {
      if (method === 'getHealth') {
        return { status: 'healthy', latestLedger: 6367500, oldestLedger: 6365041, ledgerRetentionWindow: 3000 };
      }
      if (method === 'getNetwork') return BASE_NET;
      if (method === 'getEvents') {
        calls.push({ startLedger: params.startLedger, endLedger: params.endLedger });
        return { events: filterEventsByRpcRange(events, params) };
      }
      if (method === 'getTransaction') {
        return { status: 'SUCCESS', ledger: 6365041, txHash: oldestHash };
      }
      return {};
    },
  });

  assert.deepEqual(calls, [
    { startLedger: 6366501, endLedger: 6367501 },
    { startLedger: 6365501, endLedger: 6366501 },
    { startLedger: 6365041, endLedger: 6365501 },
  ]);
  assert.deepEqual(report.recentActivity.map((r) => r.ledger), [6365041]);
  assert.equal(report.recentActivityMeta.ledgersScanned, 6367500 - 6365041 + 1);
  assert.equal(report.recentActivityMeta.coveredFullRetentionWindow, true);
});

test('28. Single-ledger retention window sends startLedger=L, endLedger=L+1 and ledgersScanned=1', async () => {
  const onlyLedger = 6486000;
  const hash = 'f'.repeat(64);
  const events = [
    { type: 'contract', contractId: PROOF_VERIFIER_ID, ledger: onlyLedger, txHash: hash, topic: [encTopic('proof_verified')] },
  ];
  const calls = [];
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    rpcCall: async (method, params) => {
      if (method === 'getHealth') {
        return { status: 'healthy', latestLedger: onlyLedger, oldestLedger: onlyLedger, ledgerRetentionWindow: 1 };
      }
      if (method === 'getNetwork') return BASE_NET;
      if (method === 'getEvents') {
        calls.push({ startLedger: params.startLedger, endLedger: params.endLedger });
        return { events: filterEventsByRpcRange(events, params) };
      }
      if (method === 'getTransaction') {
        return { status: 'SUCCESS', ledger: onlyLedger, txHash: hash };
      }
      return {};
    },
  });

  assert.deepEqual(calls, [{ startLedger: onlyLedger, endLedger: onlyLedger + 1 }]);
  assert.deepEqual(report.recentActivity.map((r) => r.ledger), [onlyLedger]);
  assert.equal(report.recentActivityMeta.ledgersScanned, 1);
  assert.equal(report.recentActivityMeta.coveredFullRetentionWindow, true);
});

test('29. Cursor pagination omits ledger bounds and stops cleanly when cursor advances past chunkEnd', async () => {
  const seenParams = [];
  const report = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: BASE_COUNTS,
    fetchJson: HEALTHY_API,
    discovery: { chunkLedgerSpan: 1000, maxChunks: 2, pageLimit: 1, maxPagesPerChunk: 2, maxTotalPages: 4, maxResults: 6 },
    rpcCall: async (method, params) => {
      if (method === 'getHealth') {
        return { status: 'healthy', latestLedger: 6486000, oldestLedger: 6480000, ledgerRetentionWindow: 6001 };
      }
      if (method === 'getNetwork') return BASE_NET;
      if (method === 'getEvents') {
        seenParams.push(params);
        if (params.startLedger === 6485001) {
          assert.equal(params.endLedger, 6486001);
          return {
            events: [{ type: 'contract', contractId: TRUST_ESCROW_ID, ledger: 6486000, txHash: '1'.repeat(64), topic: [encTopic('escrow_funded')] }],
            cursor: 'c-newer-done',
          };
        }
        if (params.pagination?.cursor === 'c-newer-done') {
          assert.equal(params.startLedger, undefined);
          assert.equal(params.endLedger, undefined);
          return { events: [], cursor: 'c-newer-done' };
        }
        if (params.startLedger === 6484001) {
          assert.equal(params.endLedger, 6485001);
          return {
            events: [{ type: 'contract', contractId: TRUST_ESCROW_ID, ledger: 6485000, txHash: '2'.repeat(64), topic: [encTopic('execution_started')] }],
            cursor: 'c-crosses-upper',
          };
        }
        if (params.pagination?.cursor === 'c-crosses-upper') {
          // Strict check: cursor call omits startLedger/endLedger
          assert.equal(params.startLedger, undefined);
          assert.equal(params.endLedger, undefined);
          // Simulates Soroban RPC advancing into ledger 6486000 from already-scanned newer chunk
          return {
            events: [{ type: 'contract', contractId: TRUST_ESCROW_ID, ledger: 6486000, txHash: '1'.repeat(64), topic: [encTopic('escrow_funded')] }],
            cursor: 'c-past-end',
          };
        }
        return { events: [] };
      }
      if (method === 'getTransaction') {
        const ledger = params.hash === '1'.repeat(64) ? 6486000 : 6485000;
        return { status: 'SUCCESS', ledger, txHash: params.hash };
      }
      return {};
    },
  });

  assert.deepEqual(report.recentActivity.map((r) => r.ledger), [6486000, 6485000]);
  assert.equal(report.recentActivityMeta.rejectedEventsCount, 0);
  assert.equal(report.recentActivityMeta.duplicateEventsSkipped, 0);
  assert.equal(report.recentActivityMeta.paginationTruncated, false);
  assert.equal(report.recentActivityMeta.ledgersScanned, 2000);
  // Confirm cursor request omitted both startLedger and endLedger
  const cursorCall = seenParams.find((p) => p.pagination?.cursor === 'c-crosses-upper');
  assert.ok(cursorCall);
  assert.equal('startLedger' in cursorCall, false);
  assert.equal('endLedger' in cursorCall, false);
});
