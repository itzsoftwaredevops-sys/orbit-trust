import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// Transpile and execute real wallet-display.ts directly (no mocks of core logic)
const walletDisplaySource = read('apps/dashboard/src/lib/wallet-display.ts');
const transpiled = ts.transpileModule(walletDisplaySource, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const walletDisplayUrl = `data:text/javascript;base64,${Buffer.from(transpiled, 'utf8').toString('base64')}`;
const wd = await import(walletDisplayUrl);

const baseInput = (overrides = {}) => ({
  direction: 'XLM_TO_USDC',
  connectionStatus: 'connected',
  balanceStatus: 'loaded',
  trustlineStatus: 'active',
  xlmBalance: '100',
  usdcBalance: '50',
  sendAmount: '5',
  hasValidQuote: true,
  minReceived: '7.0000000',
  blockedByPolicy: false,
  policyCapXlm: '25',
  ...overrides,
});

// ---------------------------------------------------------------------------
// 01–18: PHASE 15.3.1 — DIRECTION-AWARE SWAP READINESS & TRUSTLINE HARDENING
// ---------------------------------------------------------------------------

test('01. Finding 15.3-01: failed/unknown trustline lookup blocks XLM_TO_USDC with 0 prepare calls', async () => {
  for (const status of ['error', 'unknown']) {
    const r = wd.evaluateSwapReadiness(baseInput({ trustlineStatus: status, usdcBalance: null }));
    assert.equal(r.canPrepare, false, `expected blocked for ${status}`);
    assert.equal(r.addTrustline, false, `must never treat ${status} as missing`);
    assert.equal(r.requiresTrustlineDisclosure, false);
    assert.equal(r.blockReason, 'trustline-unverified');
    assert.equal(r.canRetryLookup, true);

    let calls = 0;
    let blockedReason = null;
    const out = await wd.runGuardedSwapPreparation({
      readiness: r,
      direction: 'XLM_TO_USDC',
      sendAmount: '5',
      destMin: '7.0000000',
      path: [],
      onBlocked: (res) => { blockedReason = res.blockReason; },
      prepareAndExecute: async () => { calls += 1; return { ok: true }; },
    });
    assert.equal(out, null);
    assert.equal(calls, 0);
    assert.equal(blockedReason, 'trustline-unverified');
  }
});

test('02. XLM_TO_USDC with confirmed active trustline and sufficient XLM may proceed without addTrustline', async () => {
  const r = wd.evaluateSwapReadiness(baseInput({ trustlineStatus: 'active' }));
  assert.equal(r.canPrepare, true);
  assert.equal(r.addTrustline, false);
  assert.equal(r.requiresTrustlineDisclosure, false);
  assert.equal(r.blockReason, null);
  assert.equal(r.canRetryLookup, false);

  let receivedPayload = null;
  const out = await wd.runGuardedSwapPreparation({
    readiness: r,
    direction: 'XLM_TO_USDC',
    sendAmount: '5',
    destMin: '7.0000000',
    path: [],
    onBlocked: () => { throw new Error('should not block'); },
    prepareAndExecute: async (payload) => { receivedPayload = payload; return 'prepared'; },
  });
  assert.equal(out, 'prepared');
  assert.equal(receivedPayload.addTrustline, false);
  assert.equal(receivedPayload.sendAmount, '5.0000000');
});

test('03. XLM_TO_USDC with confirmed missing trustline may proceed with addTrustline=true and disclosure', async () => {
  const r = wd.evaluateSwapReadiness(baseInput({ trustlineStatus: 'missing', usdcBalance: null }));
  assert.equal(r.canPrepare, true);
  assert.equal(r.addTrustline, true);
  assert.equal(r.requiresTrustlineDisclosure, true);
  assert.equal(r.blockReason, null);
  assert.equal(
    wd.getTrustlineDisclosure('XLM_TO_USDC', 'connected', 'missing'),
    'A USDC trustline will be included in this transaction if required.'
  );

  let receivedPayload = null;
  await wd.runGuardedSwapPreparation({
    readiness: r,
    direction: 'XLM_TO_USDC',
    sendAmount: '5',
    destMin: '7.0000000',
    path: [],
    onBlocked: () => { throw new Error('should not block'); },
    prepareAndExecute: async (payload) => { receivedPayload = payload; return 'prepared'; },
  });
  assert.equal(receivedPayload.addTrustline, true);
});

test('04. XLM_TO_USDC blocks unknown, error, loading, and idle trustline states without addTrustline', () => {
  const expected = {
    unknown: 'trustline-unverified',
    error: 'trustline-unverified',
    loading: 'trustline-loading',
    idle: 'trustline-loading',
  };
  for (const [status, reason] of Object.entries(expected)) {
    const r = wd.evaluateSwapReadiness(baseInput({ trustlineStatus: status, usdcBalance: null }));
    assert.equal(r.canPrepare, false);
    assert.equal(r.addTrustline, false);
    assert.equal(r.blockReason, reason);
  }
});

test('05. XLM_TO_USDC blocks legitimate zero and insufficient XLM while preserving 0.00 XLM formatting', () => {
  const zero = wd.evaluateSwapReadiness(baseInput({ xlmBalance: '0', sendAmount: '5' }));
  assert.equal(zero.canPrepare, false);
  assert.equal(zero.blockReason, 'insufficient-xlm');
  assert.match(zero.userMessage, /0\.00 XLM/);

  const disp = wd.resolveWalletDisplayState({
    connectionStatus: 'connected',
    balanceStatus: 'loaded',
    trustlineStatus: 'active',
    xlmBalance: '0',
    usdcBalance: '10',
  });
  assert.equal(disp.xlmDisplay, '0.00 XLM');

  const short = wd.evaluateSwapReadiness(baseInput({ xlmBalance: '4.9999999', sendAmount: '5' }));
  assert.equal(short.canPrepare, false);
  assert.equal(short.blockReason, 'insufficient-xlm');
  assert.equal(wd.compareSafeDecimals('4.9999999', '5'), -1);
  assert.equal(wd.compareSafeDecimals('5.0000000', '5'), 0);
});

test('06. USDC_TO_XLM with confirmed active trustline and sufficient positive USDC may proceed', async () => {
  const r = wd.evaluateSwapReadiness(
    baseInput({ direction: 'USDC_TO_XLM', trustlineStatus: 'active', usdcBalance: '25.5000000', sendAmount: '10' })
  );
  assert.equal(r.canPrepare, true);
  assert.equal(r.addTrustline, false);
  assert.equal(r.requiresTrustlineDisclosure, false);
  assert.equal(r.blockReason, null);

  let receivedPayload = null;
  await wd.runGuardedSwapPreparation({
    readiness: r,
    direction: 'USDC_TO_XLM',
    sendAmount: '10',
    destMin: '6.5000000',
    path: [],
    onBlocked: () => { throw new Error('should not block'); },
    prepareAndExecute: async (payload) => { receivedPayload = payload; return 'ok'; },
  });
  assert.equal(receivedPayload.addTrustline, false);
  assert.equal(receivedPayload.direction, 'USDC_TO_XLM');
});

test('07. USDC_TO_XLM preserves legitimate zero USDC balance and blocks swap', () => {
  const r = wd.evaluateSwapReadiness(
    baseInput({ direction: 'USDC_TO_XLM', trustlineStatus: 'active', usdcBalance: '0.0000000', sendAmount: '1' })
  );
  assert.equal(r.canPrepare, false);
  assert.equal(r.blockReason, 'insufficient-usdc');
  assert.match(r.userMessage, /0\.00 USDC/);
});

test('08. USDC_TO_XLM rejects insufficient positive USDC balance', () => {
  const r = wd.evaluateSwapReadiness(
    baseInput({ direction: 'USDC_TO_XLM', trustlineStatus: 'active', usdcBalance: '4.9999', sendAmount: '5' })
  );
  assert.equal(r.canPrepare, false);
  assert.equal(r.addTrustline, false);
  assert.equal(r.blockReason, 'insufficient-usdc');
});

test('09. USDC_TO_XLM blocks confirmed missing trustline without setting addTrustline', () => {
  const r = wd.evaluateSwapReadiness(
    baseInput({ direction: 'USDC_TO_XLM', trustlineStatus: 'missing', usdcBalance: null })
  );
  assert.equal(r.canPrepare, false);
  assert.equal(r.addTrustline, false);
  assert.equal(r.blockReason, 'trustline-missing');
});

test('10. USDC_TO_XLM blocks unknown, error, loading, and idle trustline states', () => {
  const expected = {
    unknown: 'trustline-unverified',
    error: 'trustline-unverified',
    loading: 'trustline-loading',
    idle: 'trustline-loading',
  };
  for (const [status, reason] of Object.entries(expected)) {
    const r = wd.evaluateSwapReadiness(
      baseInput({ direction: 'USDC_TO_XLM', trustlineStatus: status, usdcBalance: '100' })
    );
    assert.equal(r.canPrepare, false);
    assert.equal(r.addTrustline, false);
    assert.equal(r.blockReason, reason);
  }
});

test('11. USDC_TO_XLM blocks missing or malformed USDC balance when trustline is active', () => {
  for (const bad of [null, undefined, 'NaN', '-1', '']) {
    const r = wd.evaluateSwapReadiness(
      baseInput({ direction: 'USDC_TO_XLM', trustlineStatus: 'active', usdcBalance: bad })
    );
    assert.equal(r.canPrepare, false);
    assert.equal(r.blockReason, 'usdc-balance-unavailable');
    assert.equal(r.canRetryLookup, true);
  }
});

test('12. Disconnected, connecting, and wrong-network states block swap with 0 prepare calls', async () => {
  for (const conn of ['disconnected', 'connecting', 'wrong-network']) {
    const r = wd.evaluateSwapReadiness(baseInput({ connectionStatus: conn }));
    assert.equal(r.canPrepare, false);
    assert.equal(r.addTrustline, false);
    assert.equal(r.blockReason, conn);

    let calls = 0;
    await wd.runGuardedSwapPreparation({
      readiness: r,
      direction: 'XLM_TO_USDC',
      sendAmount: '5',
      destMin: '7.0000000',
      path: [],
      onBlocked: () => {},
      prepareAndExecute: async () => { calls += 1; },
    });
    assert.equal(calls, 0);
  }
});

test('13. Policy cap exceeded and missing/invalid quote block independently', () => {
  const policy = wd.evaluateSwapReadiness(baseInput({ blockedByPolicy: true, policyCapXlm: '2' }));
  assert.equal(policy.canPrepare, false);
  assert.equal(policy.blockReason, 'policy-exceeded');
  assert.match(policy.userMessage, /2 XLM/);

  const noQuote = wd.evaluateSwapReadiness(baseInput({ hasValidQuote: false, minReceived: null }));
  assert.equal(noQuote.canPrepare, false);
  assert.equal(noQuote.blockReason, 'quote-unavailable');

  const zeroMin = wd.evaluateSwapReadiness(baseInput({ hasValidQuote: true, minReceived: '0.0000000' }));
  assert.equal(zeroMin.canPrepare, false);
  assert.equal(zeroMin.blockReason, 'quote-unavailable');
});

test('14. Unrelated XLM-only operations stay functional when USDC trustline lookup failed', () => {
  const disp = wd.resolveWalletDisplayState({
    connectionStatus: 'connected',
    balanceStatus: 'loaded',
    trustlineStatus: 'error',
    xlmBalance: '100',
    usdcBalance: null,
  });
  const swap = wd.evaluateSwapReadiness(baseInput({ trustlineStatus: 'error', usdcBalance: null }));
  assert.equal(disp.canTransact, true);
  assert.equal(swap.canPrepare, false);
});

test('15. Account switching and stale async responses invalidate Wallet A and block while loading', () => {
  const guard = wd.createAsyncStateGuard();
  const tokA = guard.begin('WALLET_A');
  const tokB = guard.begin('WALLET_B');
  assert.equal(guard.isCurrent(tokA, 'WALLET_A'), false);
  assert.equal(guard.isCurrent(tokB, 'WALLET_B'), true);

  const loading = wd.evaluateSwapReadiness(baseInput({ balanceStatus: 'loading', trustlineStatus: 'loading' }));
  assert.equal(loading.canPrepare, false);
  assert.equal(loading.blockReason, 'balance-loading');

  guard.invalidate();
  assert.equal(guard.isCurrent(tokB, 'WALLET_B'), false);
});

test('16. Direct runGuardedSwapPreparation invocation while blocked never calls prepareAndExecute', async () => {
  let calls = 0;
  const cases = [
    baseInput({ connectionStatus: 'disconnected' }),
    baseInput({ connectionStatus: 'wrong-network' }),
    baseInput({ balanceStatus: 'error', xlmBalance: null }),
    baseInput({ trustlineStatus: 'unknown', usdcBalance: null }),
    baseInput({ trustlineStatus: 'error', usdcBalance: null }),
    baseInput({ trustlineStatus: 'loading', usdcBalance: null }),
    baseInput({ xlmBalance: '0' }),
    baseInput({ direction: 'USDC_TO_XLM', trustlineStatus: 'missing', usdcBalance: null }),
    baseInput({ direction: 'USDC_TO_XLM', trustlineStatus: 'active', usdcBalance: '0' }),
    baseInput({ blockedByPolicy: true }),
    baseInput({ hasValidQuote: false, minReceived: null }),
  ];

  for (const input of cases) {
    const r = wd.evaluateSwapReadiness(input);
    const out = await wd.runGuardedSwapPreparation({
      readiness: r,
      direction: input.direction,
      sendAmount: input.sendAmount,
      destMin: input.minReceived,
      path: [],
      onBlocked: () => {},
      prepareAndExecute: async () => { calls += 1; return 'unexpected'; },
    });
    assert.equal(out, null);
  }
  assert.equal(calls, 0);
});

test('17. Recovery after successful retry transitions cleanly from blocked to eligible', async () => {
  const blocked = wd.evaluateSwapReadiness(baseInput({ trustlineStatus: 'error', usdcBalance: null }));
  assert.equal(blocked.canPrepare, false);
  assert.equal(blocked.canRetryLookup, true);

  let calls = 0;
  await wd.runGuardedSwapPreparation({
    readiness: blocked,
    direction: 'XLM_TO_USDC',
    sendAmount: '5',
    destMin: '7.0000000',
    path: [],
    onBlocked: () => {},
    prepareAndExecute: async () => { calls += 1; },
  });
  assert.equal(calls, 0);

  const recoveredActive = wd.evaluateSwapReadiness(baseInput({ trustlineStatus: 'active', usdcBalance: '12.5' }));
  assert.equal(recoveredActive.canPrepare, true);
  assert.equal(recoveredActive.addTrustline, false);
  await wd.runGuardedSwapPreparation({
    readiness: recoveredActive,
    direction: 'XLM_TO_USDC',
    sendAmount: '5',
    destMin: '7.0000000',
    path: [],
    onBlocked: () => { throw new Error('should not block'); },
    prepareAndExecute: async (payload) => { calls += 1; assert.equal(payload.addTrustline, false); },
  });
  assert.equal(calls, 1);

  const recoveredMissing = wd.evaluateSwapReadiness(baseInput({ trustlineStatus: 'missing', usdcBalance: null }));
  assert.equal(recoveredMissing.canPrepare, true);
  assert.equal(recoveredMissing.addTrustline, true);
  await wd.runGuardedSwapPreparation({
    readiness: recoveredMissing,
    direction: 'XLM_TO_USDC',
    sendAmount: '5',
    destMin: '7.0000000',
    path: [],
    onBlocked: () => { throw new Error('should not block'); },
    prepareAndExecute: async (payload) => { calls += 1; assert.equal(payload.addTrustline, true); },
  });
  assert.equal(calls, 2);
});

test('18. LiveDefiWorkbench and WalletContext enforce readiness helper and remove !hasUsdcTrustline', () => {
  const defi = read('apps/dashboard/src/components/workbenches/LiveDefiWorkbench.tsx');
  const ctx = read('apps/dashboard/src/components/wallet/WalletContext.tsx');
  assert.ok(defi.includes('evaluateSwapReadiness('));
  assert.ok(defi.includes('runGuardedSwapPreparation('));
  assert.ok(defi.includes('!swapReadiness.canPrepare'));
  assert.ok(defi.includes('Retry verification'));
  assert.doesNotMatch(defi, /!hasUsdcTrustline/);
  assert.doesNotMatch(defi, /\bhasUsdcTrustline\b/);
  assert.equal((ctx.match(/refreshGuardRef\.current\.invalidate\(\)/g) || []).length >= 3, true);
});
