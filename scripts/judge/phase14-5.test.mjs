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

// ---------- Workstream 1: Frictionless Judge Onboarding ----------
test('SpotlightTour is strictly user-triggered (no auto-launch) and accessible', () => {
  const src = readFileSync('apps/dashboard/src/components/guide/SpotlightTour.tsx', 'utf8');
  assert.equal(src.includes('orbit:open-tour'), true);
  assert.equal(src.includes('window.setTimeout'), true); // settle interval stop
  assert.equal(src.includes("if (firstEl) {\n        setActive(true);"), false);
  assert.equal(src.includes("e.key === 'Escape'"), true);
  assert.equal(src.includes("e.key === 'ArrowRight'"), true);
  assert.equal(src.includes("e.key === 'ArrowLeft'"), true);
  assert.equal(src.includes('prefers-reduced-motion'), true);
  assert.equal(src.includes('catch {'), true); // safe localStorage handling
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
      return new Response(JSON.stringify({ ok: true, data: { contracts: { agentRegistry: 'CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP' } } }), { status: 200 });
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
  assert.equal(contracts.contracts.agentRegistry, 'CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP');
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
  assert.equal(modal.includes('Create Testnet Demo Wallet'), true);
  assert.equal(modal.includes('No real-world monetary value'), true);
  assert.equal(modal.includes('Balance unavailable'), true);
  assert.equal(bar.includes('Balance unavailable'), true);
  assert.equal(ctx.includes('Test SDF Network ; September 2015'), true);
});

// ---------- Workstream 4: Live Evidence Verifier Engine Tests ----------
test('chain-verifier covers all 9 explicit verification states and strict failure boundaries', async () => {
  // Dynamically load TS module transpiled by checking invariants directly via TypeScript compiler
  const ts = await import('typescript');
  const verifierSrc = readFileSync('apps/dashboard/src/lib/chain-verifier.ts', 'utf8')
    .replace(
      "import { scValToNative, xdr } from '@stellar/stellar-sdk';",
      "const scValToNative = (v) => v; const xdr = { ScVal: { fromXDR: (s) => s } };"
    );
  const transpiled = ts.default.transpileModule(verifierSrc, {
    compilerOptions: { module: ts.default.ModuleKind.ESNext, target: ts.default.ScriptTarget.ES2022 },
  }).outputText;
  const mod = await import(`data:text/javascript;base64,${Buffer.from(transpiled).toString('base64')}`);
  const { runChainVerification, ORBIT_CONTRACT_MAP, EXPECTED_TESTNET_PASSPHRASE } = mod;
  const validContract = Object.keys(ORBIT_CONTRACT_MAP)[0];

  const baseHealth = { status: 'healthy', latestLedger: 6486000, oldestLedger: 6365000, ledgerRetentionWindow: 120960 };
  const baseNet = { protocolVersion: 30, passphrase: EXPECTED_TESTNET_PASSPHRASE };

  // 1. Happy path: recent VERIFIED_LIVE + VERIFIED_CONTRACT_STATE + ARCHIVED historical + healthy API
  const okReport = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    now: () => new Date('2026-12-28T12:00:00.000Z'),
    readContractState: async () => ({ latestLedger: 6486000, agentCount: 7, agreementCount: 6, verificationCount: 5 }),
    fetchJson: async (url) => {
      if (url.endsWith('/ready')) return { json: { database: 'connected', network: 'testnet' }, latencyMs: 12 };
      if (url.endsWith('/contracts')) return { json: { data: { contracts: { a: '1', b: '2', c: '3', d: '4', e: '5' } } }, latencyMs: 10 };
      if (url.endsWith('/indexer/status')) return { json: { data: { totalIndexedEvents: 47 } }, latencyMs: 10 };
      return { json: { data: { totalVerifiedRecords: 3 } }, latencyMs: 10 };
    },
    rpcCall: async (method, params) => {
      if (method === 'getHealth') return baseHealth;
      if (method === 'getNetwork') return baseNet;
      if (method === 'getEvents') {
        return {
          events: [
            { contractId: validContract, ledger: 6485990, txHash: 'a'.repeat(64), ledgerClosedAt: '2026-12-28T11:59:00Z' },
            { contractId: 'CUNRELATEDCONTRACT123', ledger: 6485995, txHash: 'b'.repeat(64) }, // must be ignored!
          ],
        };
      }
      if (method === 'getTransaction' && params.hash === 'a'.repeat(64)) {
        return { status: 'SUCCESS', ledger: 6485990 };
      }
      throw new Error('Unexpected call');
    },
  });
  assert.equal(okReport.stellarRpc.state, 'VERIFIED_LIVE');
  assert.equal(okReport.contractState.state, 'VERIFIED_CONTRACT_STATE');
  assert.equal(okReport.recentActivity.length, 1);
  assert.equal(okReport.recentActivity[0].verificationState, 'VERIFIED_LIVE');
  assert.equal(okReport.historicalMilestones.length, 6);
  assert.equal(okReport.historicalMilestones.every((m) => m.verificationState === 'ARCHIVED_OUTSIDE_RPC_WINDOW'), true);
  assert.equal(okReport.historicalMilestones.every((m) => m.verifiedLedger === null), true);
  assert.equal(okReport.apiStack.reachable, true);

  // 2. Network mismatch refuses VERIFIED_LIVE
  const mismatch = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: async () => ({ latestLedger: 1, agentCount: 1, agreementCount: 1, verificationCount: 1 }),
    fetchJson: async () => { throw new Error('offline'); },
    rpcCall: async (method) => (method === 'getHealth' ? baseHealth : { protocolVersion: 30, passphrase: 'Public Global Stellar Network ; September 2015' }),
  });
  assert.equal(mismatch.stellarRpc.state, 'NETWORK_MISMATCH');
  assert.equal(mismatch.recentActivity.length, 0);
  assert.equal(mismatch.historicalMilestones.every((m) => m.verificationState === 'NETWORK_MISMATCH'), true);
  assert.equal(mismatch.apiStack.reachable, false);

  // 3. RPC unavailable while API stays healthy
  const rpcDown = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: async () => ({ latestLedger: null, agentCount: null, agreementCount: null, verificationCount: null }),
    fetchJson: async (url) => (url.endsWith('/ready') ? { json: { database: 'connected', network: 'testnet' }, latencyMs: 5 } : { json: { data: {} }, latencyMs: 5 }),
    rpcCall: async () => { throw new Error('RPC timeout'); },
  });
  assert.equal(rpcDown.stellarRpc.state, 'NETWORK_UNAVAILABLE');
  assert.equal(rpcDown.apiStack.reachable, true);
  assert.equal(rpcDown.historicalMilestones.every((m) => m.verificationState === 'NETWORK_UNAVAILABLE'), true);

  // 4. In-window NOT_FOUND, FAILED, LOOKUP_ERROR, and empty recent activity (never auto-archived!)
  const inWindow = await runChainVerification({
    apiV1Base: 'https://api.orbit-trust.xyz/api/v1',
    readContractState: async () => ({ latestLedger: 6486000, agentCount: 7, agreementCount: 6, verificationCount: 5 }),
    fetchJson: async () => { throw new Error('API down'); },
    rpcCall: async (method, params) => {
      if (method === 'getHealth') return { status: 'healthy', latestLedger: 6486000, oldestLedger: 6200000, ledgerRetentionWindow: 286000 };
      if (method === 'getNetwork') return baseNet;
      if (method === 'getEvents') return { events: [] };
      if (method === 'getTransaction') {
        if (params.hash === '5fdc7bdcf9e8bae118abe8e1821f4daa37a1cda8892db8d2ab067d7190f02b24') return { status: 'NOT_FOUND' };
        if (params.hash === '0052f51c50872ba9084225675c2e8000577b5aa33e299e3b3410ca68f4fd6a6e') return { status: 'FAILED', ledger: 6279249 };
        throw new Error('HTTP 429 rate limited');
      }
      return {};
    },
  });
  assert.equal(inWindow.recentActivity.length, 0);
  assert.equal(inWindow.apiStack.reachable, false);
  assert.equal(inWindow.stellarRpc.state, 'VERIFIED_LIVE');
  assert.equal(inWindow.historicalMilestones[0].verificationState, 'NOT_FOUND');
  assert.equal(inWindow.historicalMilestones[1].verificationState, 'FAILED');
  assert.equal(inWindow.historicalMilestones[2].verificationState, 'LOOKUP_ERROR');
});
