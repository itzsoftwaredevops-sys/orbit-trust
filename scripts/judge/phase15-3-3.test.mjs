import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import module from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// Load real wallet-display.ts and defi-swap-controller.ts via Node 24 registerHooks (zero duplicated logic)
const HOOK_KEY = '__orbit1533Hooks__';
const MOCK_STATE = {
  wallet: null,
  lastCapture: null,
  hookRegistered: false,
};
globalThis[HOOK_KEY] = MOCK_STATE;

function transpileTs(source, fileName, jsx = false) {
  return ts.transpileModule(source, {
    fileName,
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      jsx: jsx ? ts.JsxEmit.ReactJSX : ts.JsxEmit.None,
      esModuleInterop: true,
    },
  }).outputText;
}

if (!MOCK_STATE.hookRegistered) {
  const reactUrl = pathToFileURL(path.join(ROOT, 'node_modules/react/index.js')).href;
  const jsxRuntimeUrl = pathToFileURL(path.join(ROOT, 'node_modules/react/jsx-runtime.js')).href;
  module.registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === 'react' && context.parentURL?.startsWith('virtual:')) {
        return { url: reactUrl, shortCircuit: true };
      }
      if (specifier === 'react/jsx-runtime' && context.parentURL?.startsWith('virtual:')) {
        return { url: jsxRuntimeUrl, shortCircuit: true };
      }
      if (specifier === '@/components/wallet/WalletContext') {
        return { url: 'virtual:mock-wallet-context', shortCircuit: true };
      }
      if (specifier === '@/components/ui/Primitives') {
        return { url: 'virtual:mock-primitives', shortCircuit: true };
      }
      if (specifier === 'lucide-react') {
        return { url: 'virtual:mock-lucide', shortCircuit: true };
      }
      if (specifier.startsWith('@/')) {
        const base = path.join(ROOT, 'apps/dashboard/src', specifier.slice(2));
        for (const ext of ['.ts', '.tsx', '.js']) {
          if (fs.existsSync(base + ext)) {
            return { url: pathToFileURL(base + ext).href, shortCircuit: true };
          }
        }
      }
      if (specifier.startsWith('./') && context.parentURL?.startsWith('file:')) {
        const parentDir = path.dirname(fileURLToPath(context.parentURL));
        const base = path.join(parentDir, specifier);
        if (!path.extname(base)) {
          for (const ext of ['.ts', '.tsx']) {
            if (fs.existsSync(base + ext)) {
              return { url: pathToFileURL(base + ext).href, shortCircuit: true };
            }
          }
        }
      }
      return nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      if (url === 'virtual:mock-wallet-context') {
        return {
          format: 'module',
          shortCircuit: true,
          source: `export function useWallet() { return globalThis.${HOOK_KEY}.wallet; }`,
        };
      }
      if (url === 'virtual:mock-primitives') {
        return {
          format: 'module',
          shortCircuit: true,
          source: `
            import React from 'react';
            export function Badge({ children }) { return React.createElement('span', null, children); }
            export function StellarExplorerLink({ value }) { return React.createElement('a', { href: '#' }, String(value)); }
          `,
        };
      }
      if (url === 'virtual:mock-lucide') {
        const names = [
          'AlertTriangle',
          'ArrowDownUp',
          'ArrowLeftRight',
          'CheckCircle2',
          'Droplets',
          'Loader2',
          'RefreshCw',
          'ShieldCheck',
          'Wallet',
        ];
        const exports = names
          .map((n) => `export function ${n}(p) { return React.createElement('svg', p); }`)
          .join('\n');
        return {
          format: 'module',
          shortCircuit: true,
          source: `import React from 'react';\n${exports}`,
        };
      }
      if (url.startsWith('file:') && (url.endsWith('.ts') || url.endsWith('.tsx'))) {
        const filePath = fileURLToPath(url);
        const raw = fs.readFileSync(filePath, 'utf8');
        return {
          format: 'module',
          shortCircuit: true,
          source: transpileTs(raw, filePath, url.endsWith('.tsx')),
        };
      }
      return nextLoad(url, context);
    },
  });
  MOCK_STATE.hookRegistered = true;
}

const wd = await import(pathToFileURL(path.join(ROOT, 'apps/dashboard/src/lib/wallet-display.ts')).href);
const ctrlMod = await import(pathToFileURL(path.join(ROOT, 'apps/dashboard/src/lib/defi-swap-controller.ts')).href);
const workbenchMod = await import(
  pathToFileURL(path.join(ROOT, 'apps/dashboard/src/components/workbenches/LiveDefiWorkbench.tsx')).href
);

const USDC_ISSUER = wd.TESTNET_USDC_ISSUER;
const OTHER_ISSUER = 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN';
const OLD_HOP = { asset_type: 'credit_alphanum4', asset_code: 'OLDA', asset_issuer: USDC_ISSUER };
const NEW_HOP = { asset_type: 'credit_alphanum4', asset_code: 'NEWB', asset_issuer: USDC_ISSUER };

function connectedWallet(overrides = {}) {
  return {
    publicKey: 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF',
    connectionStatus: 'connected',
    balanceStatus: 'loaded',
    trustlineStatus: 'active',
    xlmBalance: '100',
    usdcBalance: '50',
    connecting: false,
    onChainCounts: { latestLedger: 6509000, agentCount: 10, agreementCount: 13, verificationCount: 3 },
    openWalletSelector: () => {},
    executeAction: async () => ({ hash: 'a'.repeat(64), ledger: 6509001 }),
    refreshBalance: async () => {},
    ...overrides,
  };
}

function makeQuote(overrides = {}) {
  const dir = overrides.direction ?? 'XLM_TO_USDC';
  const assets = wd.getExpectedSwapAssets(dir, overrides.usdcIssuer ?? USDC_ISSUER);
  const now = overrides.quotedAtMs ?? 1_000_000;
  return {
    direction: dir,
    sourceAmount: '5.0000000',
    destinationAmount: '7.0000000',
    rate: '1.400000',
    path: [OLD_HOP],
    usdcIssuer: USDC_ISSUER,
    sourceAsset: assets.sourceAsset,
    destinationAsset: assets.destinationAsset,
    requestId: 1,
    quotedAtMs: now,
    expiresAtMs: now + 30_000,
    ...overrides,
  };
}

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeJsonResponse(data, ok = true, status = ok ? 200 : 400) {
  return {
    ok,
    status,
    json: async () => (ok ? { ok: true, data } : { ok: false, error: { message: data } }),
  };
}

function makeApiQuote(direction, sourceAmount, destinationAmount, pathArr = []) {
  return {
    direction,
    sourceAmount,
    destinationAmount,
    rate: (Number(destinationAmount) / Number(sourceAmount)).toFixed(6),
    path: pathArr,
    usdcIssuer: USDC_ISSUER,
    pools: [],
  };
}

const flush = () => new Promise((r) => setImmediate(r));

// ---------------------------------------------------------------------------
// 01–27: QUOTATION IDENTITY, PRECISION, ASYNC INTEGRITY & SUBMISSION SAFETY
// ---------------------------------------------------------------------------

test('01. Valid matching quotation passes validation and authorizes exact snapshot', async () => {
  const q = makeQuote();
  const qv = wd.validateSwapQuote({
    quote: q,
    expectedDirection: 'XLM_TO_USDC',
    expectedSourceAmount: '5',
    activeRequestId: 1,
    slippagePct: '1.0',
    nowMs: 1_005_000,
  });
  assert.equal(qv.valid, true);
  assert.equal(qv.snapshot.minReceived, '6.9300000');
  assert.equal(qv.snapshot.sourceAmount, '5.0000000');

  let payload = null;
  const readiness = wd.evaluateSwapReadiness({
    direction: 'XLM_TO_USDC',
    connectionStatus: 'connected',
    balanceStatus: 'loaded',
    trustlineStatus: 'active',
    xlmBalance: '100',
    usdcBalance: '50',
    sendAmount: '5',
    hasValidQuote: qv.valid,
    minReceived: qv.snapshot.minReceived,
    blockedByPolicy: false,
    quoteValidation: qv,
    slippagePct: '1.0',
    nowMs: 1_005_000,
  });
  assert.equal(readiness.canPrepare, true);
  await wd.runGuardedSwapPreparation({
    readiness,
    direction: 'XLM_TO_USDC',
    sendAmount: '5',
    destMin: qv.snapshot.minReceived,
    path: qv.snapshot.path,
    validatedSnapshot: qv.snapshot,
    nowMs: 1_005_000,
    onBlocked: () => { throw new Error('unexpected block'); },
    prepareAndExecute: async (p) => { payload = p; },
  });
  assert.equal(payload.sendAmount, '5.0000000');
  assert.equal(payload.destMin, '6.9300000');
  assert.equal(payload.path[0].asset_code, 'OLDA');
});

test('02. Changed amount before debounce begins synchronously invalidates quote and blocks submit', async () => {
  let now = 1_000_000;
  const calls = [];
  const ctrl = ctrlMod.createDefiSwapController({
    nowImpl: () => now,
    debounceMs: 500,
    initialAmount: '5',
    fetchImpl: async (url) => {
      calls.push(url);
      return makeJsonResponse(makeApiQuote('XLM_TO_USDC', '5', '7', [OLD_HOP]));
    },
  });
  ctrl.refreshQuote();
  await flush();
  assert.equal(ctrl.getDerivedState(connectedWallet(), now).swapReadiness.canPrepare, true);

  // Change 5 -> 10 before 500ms debounce fires
  ctrl.setAmount('10');
  const afterChange = ctrl.getDerivedState(connectedWallet(), now);
  assert.equal(afterChange.quoteValidation.valid, false);
  assert.equal(afterChange.minReceived, null);
  assert.equal(afterChange.swapReadiness.canPrepare, false);
  assert.equal(calls.length, 1); // debounce has not fired yet

  let prepared = 0;
  const out = await ctrl.submitSwap(connectedWallet(), {
    openWalletSelector: () => {},
    executeAction: async () => { prepared += 1; return { hash: 'x', ledger: 1 }; },
    refreshBalance: async () => {},
  });
  assert.equal(out, null);
  assert.equal(prepared, 0);
  ctrl.dispose();
});

test('03. Changed amount during in-flight request aborts old request and invalidates quote', async () => {
  const signals = [];
  const deferreds = [];
  const ctrl = ctrlMod.createDefiSwapController({
    debounceMs: 0,
    initialAmount: '5',
    fetchImpl: async (_url, init) => {
      signals.push(init.signal);
      const d = createDeferred();
      deferreds.push(d);
      return d.promise;
    },
  });
  ctrl.refreshQuote();
  await flush();
  assert.equal(signals[0].aborted, false);

  ctrl.setAmount('10');
  assert.equal(signals[0].aborted, true);
  assert.equal(ctrl.getDerivedState(connectedWallet()).swapReadiness.canPrepare, false);

  deferreds[0].resolve(makeJsonResponse(makeApiQuote('XLM_TO_USDC', '5', '7', [OLD_HOP])));
  await flush();
  assert.equal(ctrl.getState().quote, null);
  assert.equal(ctrl.getDerivedState(connectedWallet()).swapReadiness.canPrepare, false);
  ctrl.dispose();
});

test('04. Changed direction before debounce synchronously invalidates previous direction quote', async () => {
  let now = 2_000_000;
  const ctrl = ctrlMod.createDefiSwapController({
    nowImpl: () => now,
    debounceMs: 500,
    initialAmount: '5',
    fetchImpl: async () => makeJsonResponse(makeApiQuote('XLM_TO_USDC', '5', '7', [OLD_HOP])),
  });
  ctrl.refreshQuote();
  await flush();
  assert.equal(ctrl.getDerivedState(connectedWallet(), now).swapReadiness.canPrepare, true);

  ctrl.flipDirection();
  const afterFlip = ctrl.getDerivedState(connectedWallet(), now);
  assert.equal(afterFlip.quoteValidation.valid, false);
  assert.equal(afterFlip.swapReadiness.canPrepare, false);

  let prepared = 0;
  await ctrl.submitSwap(connectedWallet(), {
    openWalletSelector: () => {},
    executeAction: async () => { prepared += 1; return { hash: 'x', ledger: 1 }; },
    refreshBalance: async () => {},
  });
  assert.equal(prepared, 0);
  ctrl.dispose();
});

test('05. Changed direction during in-flight request aborts earlier request and stays blocked', async () => {
  const signals = [];
  const d1 = createDeferred();
  const d2 = createDeferred();
  let idx = 0;
  const ctrl = ctrlMod.createDefiSwapController({
    debounceMs: 0,
    initialAmount: '5',
    fetchImpl: async (_url, init) => {
      signals.push(init.signal);
      return idx++ === 0 ? d1.promise : d2.promise;
    },
  });
  ctrl.refreshQuote();
  ctrl.setDirection('USDC_TO_XLM');
  assert.equal(signals[0].aborted, true);
  assert.equal(ctrl.getDerivedState(connectedWallet()).swapReadiness.canPrepare, false);

  d1.resolve(makeJsonResponse(makeApiQuote('XLM_TO_USDC', '5', '7', [OLD_HOP])));
  await flush();
  assert.equal(ctrl.getDerivedState(connectedWallet()).swapReadiness.canPrepare, false);

  d2.resolve(makeJsonResponse(makeApiQuote('USDC_TO_XLM', '5', '3.5', [NEW_HOP])));
  await flush();
  const ready = ctrl.getDerivedState(connectedWallet());
  assert.equal(ready.swapReadiness.canPrepare, true);
  assert.equal(ready.quoteValidation.snapshot.direction, 'USDC_TO_XLM');
  ctrl.dispose();
});

test('06. Out-of-order response: previous quote resolving after newer quote is discarded', async () => {
  const d1 = createDeferred();
  const d2 = createDeferred();
  let idx = 0;
  const ctrl = ctrlMod.createDefiSwapController({
    debounceMs: 0,
    initialAmount: '5',
    fetchImpl: async () => (idx++ === 0 ? d1.promise : d2.promise),
  });
  ctrl.refreshQuote();
  ctrl.setAmount('10');

  d2.resolve(makeJsonResponse(makeApiQuote('XLM_TO_USDC', '10', '14.5', [NEW_HOP])));
  await flush();
  assert.equal(ctrl.getDerivedState(connectedWallet()).minReceived, '14.3550000');

  // Older request resolves late — MUST NOT overwrite newer 10 XLM quote
  d1.resolve(makeJsonResponse(makeApiQuote('XLM_TO_USDC', '5', '7', [OLD_HOP])));
  await flush();
  const d = ctrl.getDerivedState(connectedWallet());
  assert.equal(d.quoteValidation.valid, true);
  assert.equal(d.quoteValidation.snapshot.sourceAmount, '10.0000000');
  assert.equal(d.quoteValidation.snapshot.minReceived, '14.3550000');
  assert.equal(d.quoteValidation.snapshot.path[0].asset_code, 'NEWB');
  ctrl.dispose();
});

test('07. Failed replacement quotation keeps swap blocked without resurrecting old quote', async () => {
  let step = 0;
  const ctrl = ctrlMod.createDefiSwapController({
    debounceMs: 0,
    initialAmount: '5',
    fetchImpl: async () => {
      if (step++ === 0) return makeJsonResponse(makeApiQuote('XLM_TO_USDC', '5', '7', [OLD_HOP]));
      return makeJsonResponse('No active liquidity route', false, 400);
    },
  });
  ctrl.refreshQuote();
  await flush();
  assert.equal(ctrl.getDerivedState(connectedWallet()).swapReadiness.canPrepare, true);

  ctrl.setAmount('10');
  await flush();
  const d = ctrl.getDerivedState(connectedWallet());
  assert.equal(d.swapReadiness.canPrepare, false);
  assert.equal(d.swapReadiness.blockReason, 'quote-failed');
  assert.equal(d.swapReadiness.canRefreshQuote, true);
  assert.equal(ctrl.getState().quote, null);
  ctrl.dispose();
});

test('08. Missing quotation is rejected', () => {
  const qv = wd.validateSwapQuote({
    quote: null,
    expectedDirection: 'XLM_TO_USDC',
    expectedSourceAmount: '5',
    slippagePct: '1.0',
  });
  assert.equal(qv.valid, false);
  assert.equal(qv.reason, 'quote-missing');
});

test('09. Invalid source amounts are rejected', () => {
  for (const bad of ['0', '-5', 'NaN', 'Infinity', '1e5', '1.00000001', '', 'abc']) {
    const qv = wd.validateSwapQuote({
      quote: makeQuote(),
      expectedDirection: 'XLM_TO_USDC',
      expectedSourceAmount: bad,
      slippagePct: '1.0',
      nowMs: 1_005_000,
    });
    assert.equal(qv.valid, false, `expected invalid for ${bad}`);
    assert.equal(qv.reason, 'invalid-amount');
  }
});

test('10. Mismatched destination asset or USDC issuer is rejected', () => {
  const badIssuer = makeQuote({ usdcIssuer: OTHER_ISSUER });
  assert.equal(
    wd.validateSwapQuote({
      quote: badIssuer,
      expectedDirection: 'XLM_TO_USDC',
      expectedSourceAmount: '5',
      slippagePct: '1.0',
      nowMs: 1_005_000,
    }).reason,
    'quote-asset-mismatch'
  );

  const badDestAsset = makeQuote({
    destinationAsset: { type: 'credit_alphanum4', code: 'EURC', issuer: USDC_ISSUER },
  });
  assert.equal(
    wd.validateSwapQuote({
      quote: badDestAsset,
      expectedDirection: 'XLM_TO_USDC',
      expectedSourceAmount: '5',
      slippagePct: '1.0',
      nowMs: 1_005_000,
    }).reason,
    'quote-asset-mismatch'
  );
});

test('11. Mismatched quote direction is rejected', () => {
  const qv = wd.validateSwapQuote({
    quote: makeQuote({ direction: 'XLM_TO_USDC' }),
    expectedDirection: 'USDC_TO_XLM',
    expectedSourceAmount: '5',
    slippagePct: '1.0',
    nowMs: 1_005_000,
  });
  assert.equal(qv.valid, false);
  assert.equal(qv.reason, 'quote-direction-mismatch');
});

test('12. Expired quotation is rejected', () => {
  const q = makeQuote({ quotedAtMs: 1_000_000, expiresAtMs: 1_030_000 });
  const qv = wd.validateSwapQuote({
    quote: q,
    expectedDirection: 'XLM_TO_USDC',
    expectedSourceAmount: '5',
    slippagePct: '1.0',
    nowMs: 1_030_000,
  });
  assert.equal(qv.valid, false);
  assert.equal(qv.reason, 'quote-expired');
});

test('13. Malformed quotation (bad path, >5 hops, invalid timestamps) is rejected', () => {
  const badHop = makeQuote({ path: [{ asset_type: 'credit_alphanum4', asset_code: 'BAD', asset_issuer: 'NOT_A_KEY' }] });
  const tooLong = makeQuote({ path: Array(6).fill({ asset_type: 'native' }) });
  const badTime = makeQuote({ quotedAtMs: 2_000_000, expiresAtMs: 1_000_000 });
  for (const q of [badHop, tooLong, badTime]) {
    assert.equal(
      wd.validateSwapQuote({
        quote: q,
        expectedDirection: 'XLM_TO_USDC',
        expectedSourceAmount: '5',
        slippagePct: '1.0',
        nowMs: 1_005_000,
      }).reason,
      'quote-malformed'
    );
  }
});

test('14. Invalid destination amount is rejected', () => {
  for (const bad of ['0', '-1', 'NaN', '1.12345678', '']) {
    const qv = wd.validateSwapQuote({
      quote: makeQuote({ destinationAmount: bad }),
      expectedDirection: 'XLM_TO_USDC',
      expectedSourceAmount: '5',
      slippagePct: '1.0',
      nowMs: 1_005_000,
    });
    assert.equal(qv.valid, false);
    assert.equal(qv.reason, 'quote-invalid-destination');
  }
});

test('15. Invalid slippage values are rejected', () => {
  for (const bad of ['-1', '0', '50.01', '100', 'NaN', 'Infinity', 'abc', '1.005', '']) {
    assert.equal(wd.parseSlippageBps(bad), null, `expected null for ${bad}`);
    assert.equal(wd.calculateMinReceived('10', bad), null);
    assert.equal(
      wd.validateSwapQuote({
        quote: makeQuote(),
        expectedDirection: 'XLM_TO_USDC',
        expectedSourceAmount: '5',
        slippagePct: bad,
        nowMs: 1_005_000,
      }).reason,
      'invalid-slippage'
    );
  }
});

test('16. Seven-decimal precision and exact BigInt floor rounding (zero float drift)', () => {
  // 1.0000001 * 0.99 = 0.990000099 -> floor to 7 decimals = 0.9900000
  assert.equal(wd.calculateMinReceived('1.0000001', '1.0'), '0.9900000');
  // 7.0000000 * 0.99 = 6.9300000 exact
  assert.equal(wd.calculateMinReceived('7.0000000', '1.0'), '6.9300000');
  // 10.0000000 * 0.995 = 9.9500000 exact
  assert.equal(wd.calculateMinReceived('10', '0.5'), '9.9500000');
  // 0.0000001 * 0.99 = 0.000000099 -> floors to 0 -> null
  assert.equal(wd.calculateMinReceived('0.0000001', '1.0'), null);
});

test('17. Canonically equivalent decimal inputs match the same quotation', () => {
  const q = makeQuote({ sourceAmount: '5.0000000' });
  for (const equiv of ['5', '5.0', '5.00', '5.0000000']) {
    const qv = wd.validateSwapQuote({
      quote: q,
      expectedDirection: 'XLM_TO_USDC',
      expectedSourceAmount: equiv,
      slippagePct: '1.0',
      nowMs: 1_005_000,
    });
    assert.equal(qv.valid, true, `expected match for ${equiv}`);
    assert.equal(qv.snapshot.sourceAmount, '5.0000000');
  }
});

test('18. Updated minimum received applies immediately after quote replacement', async () => {
  let step = 0;
  const ctrl = ctrlMod.createDefiSwapController({
    debounceMs: 0,
    initialAmount: '5',
    fetchImpl: async () =>
      step++ === 0
        ? makeJsonResponse(makeApiQuote('XLM_TO_USDC', '5', '7.0000000', [OLD_HOP]))
        : makeJsonResponse(makeApiQuote('XLM_TO_USDC', '10', '14.2000000', [NEW_HOP])),
  });
  ctrl.refreshQuote();
  await flush();
  assert.equal(ctrl.getDerivedState(connectedWallet()).minReceived, '6.9300000');

  ctrl.setAmount('10');
  await flush();
  assert.equal(ctrl.getDerivedState(connectedWallet()).minReceived, '14.0580000');
  ctrl.dispose();
});

test('19. Previous liquidity path cannot be reused after quote replacement', async () => {
  let step = 0;
  let captured = null;
  const ctrl = ctrlMod.createDefiSwapController({
    debounceMs: 0,
    initialAmount: '5',
    fetchImpl: async () =>
      step++ === 0
        ? makeJsonResponse(makeApiQuote('XLM_TO_USDC', '5', '7', [OLD_HOP]))
        : makeJsonResponse(makeApiQuote('XLM_TO_USDC', '10', '14', [NEW_HOP])),
  });
  ctrl.refreshQuote();
  await flush();
  ctrl.setAmount('10');
  await flush();

  await ctrl.submitSwap(connectedWallet(), {
    openWalletSelector: () => {},
    executeAction: async (opts) => { captured = opts.args; return { hash: 'b'.repeat(64), ledger: 123 }; },
    refreshBalance: async () => {},
  });
  assert.equal(captured.sendAmount, '10.0000000');
  assert.equal(captured.destMin, '13.8600000');
  assert.equal(captured.path[0].asset_code, 'NEWB');
  ctrl.dispose();
});

test('20. Preset amount selection invalidates stale quote and fetches matching quote', async () => {
  const seen = [];
  const d = createDeferred();
  let step = 0;
  const ctrl = ctrlMod.createDefiSwapController({
    debounceMs: 0,
    initialAmount: '5',
    fetchImpl: async (url) => {
      seen.push(url);
      if (step++ === 0) return makeJsonResponse(makeApiQuote('XLM_TO_USDC', '5', '7', [OLD_HOP]));
      return d.promise;
    },
  });
  ctrl.refreshQuote();
  await flush();
  ctrl.setPresetAmount('25');
  assert.equal(ctrl.getDerivedState(connectedWallet()).swapReadiness.canPrepare, false);
  d.resolve(makeJsonResponse(makeApiQuote('XLM_TO_USDC', '25', '35', [NEW_HOP])));
  await flush();
  assert.equal(ctrl.getDerivedState(connectedWallet()).swapReadiness.canPrepare, true);
  assert.match(seen[1], /amount=25\.0000000/);
  ctrl.dispose();
});

test('21. Clearing amount invalidates quote and cancels pending request', async () => {
  const d = createDeferred();
  let sig = null;
  const ctrl = ctrlMod.createDefiSwapController({
    debounceMs: 0,
    initialAmount: '5',
    fetchImpl: async (_url, init) => { sig = init.signal; return d.promise; },
  });
  ctrl.refreshQuote();
  ctrl.clearAmount();
  assert.equal(sig.aborted, true);
  assert.equal(ctrl.getDerivedState(connectedWallet()).swapReadiness.blockReason, 'invalid-amount');
  assert.equal(ctrl.getState().quoteLoading, false);
  ctrl.dispose();
});

test('22. Direct handler submission with stale quotation invokes 0 preparation calls', async () => {
  const stale = makeQuote({ sourceAmount: '5.0000000', requestId: 1 });
  const readiness = wd.evaluateSwapReadiness({
    direction: 'XLM_TO_USDC',
    connectionStatus: 'connected',
    balanceStatus: 'loaded',
    trustlineStatus: 'active',
    xlmBalance: '100',
    usdcBalance: '50',
    sendAmount: '10',
    hasValidQuote: true,
    minReceived: '6.9300000',
    blockedByPolicy: false,
    quote: stale,
    activeQuoteRequestId: 2,
    slippagePct: '1.0',
    nowMs: 1_005_000,
  });
  assert.equal(readiness.canPrepare, false);

  let calls = 0;
  const out = await wd.runGuardedSwapPreparation({
    readiness,
    direction: 'XLM_TO_USDC',
    sendAmount: '10',
    destMin: '6.9300000',
    path: [OLD_HOP],
    onBlocked: () => {},
    prepareAndExecute: async () => { calls += 1; },
  });
  assert.equal(out, null);
  assert.equal(calls, 0);
});

test('23. Policy evaluation uses current verified quotation only for USDC_TO_XLM', () => {
  const invalidQv = wd.validateSwapQuote({
    quote: makeQuote({ direction: 'USDC_TO_XLM', destinationAmount: '100.0000000' }),
    expectedDirection: 'USDC_TO_XLM',
    expectedSourceAmount: '10', // mismatch!
    slippagePct: '1.0',
    nowMs: 1_005_000,
  });
  assert.equal(invalidQv.valid, false);
  const stalePolicy = wd.evaluateSwapPolicyCap({
    direction: 'USDC_TO_XLM',
    sendAmount: '10',
    maxCapXlm: '25',
    quoteValidation: invalidQv,
  });
  assert.equal(stalePolicy.impliedXlmValue, null);
  assert.equal(stalePolicy.blockedByPolicy, false);

  const validQv = wd.validateSwapQuote({
    quote: makeQuote({ direction: 'USDC_TO_XLM', sourceAmount: '10.0000000', destinationAmount: '30.0000000' }),
    expectedDirection: 'USDC_TO_XLM',
    expectedSourceAmount: '10',
    slippagePct: '1.0',
    nowMs: 1_005_000,
  });
  const livePolicy = wd.evaluateSwapPolicyCap({
    direction: 'USDC_TO_XLM',
    sendAmount: '10',
    maxCapXlm: '25',
    quoteValidation: validQv,
  });
  assert.equal(livePolicy.impliedXlmValue, '30.0000000');
  assert.equal(livePolicy.blockedByPolicy, true);
});

test('24. Duplicate submission protection blocks concurrent second executeAction call', async () => {
  const execDeferred = createDeferred();
  let execCalls = 0;
  const ctrl = ctrlMod.createDefiSwapController({
    debounceMs: 0,
    initialAmount: '5',
    fetchImpl: async () => makeJsonResponse(makeApiQuote('XLM_TO_USDC', '5', '7', [OLD_HOP])),
  });
  ctrl.refreshQuote();
  await flush();

  const callbacks = {
    openWalletSelector: () => {},
    executeAction: async () => { execCalls += 1; return execDeferred.promise; },
    refreshBalance: async () => {},
  };
  const p1 = ctrl.submitSwap(connectedWallet(), callbacks);
  const p2 = ctrl.submitSwap(connectedWallet(), callbacks);
  execDeferred.resolve({ hash: 'c'.repeat(64), ledger: 999 });
  await Promise.all([p1, p2]);
  assert.equal(execCalls, 1);
  ctrl.dispose();
});

test('25. Recovery following a successful replacement quote restores eligibility', async () => {
  let step = 0;
  const ctrl = ctrlMod.createDefiSwapController({
    debounceMs: 0,
    initialAmount: '5',
    fetchImpl: async () => {
      step += 1;
      if (step === 1) return makeJsonResponse('Temporary error', false, 500);
      return makeJsonResponse(makeApiQuote('XLM_TO_USDC', '5', '7.2', [NEW_HOP]));
    },
  });
  ctrl.refreshQuote();
  await flush();
  assert.equal(ctrl.getDerivedState(connectedWallet()).swapReadiness.canPrepare, false);

  ctrl.refreshQuote();
  await flush();
  const recovered = ctrl.getDerivedState(connectedWallet());
  assert.equal(recovered.swapReadiness.canPrepare, true);
  assert.equal(recovered.minReceived, '7.1280000');
  ctrl.dispose();
});

test('26. Trustline regression protection preserved alongside quotation binding', () => {
  const q = makeQuote();
  const err = wd.evaluateSwapReadiness({
    direction: 'XLM_TO_USDC',
    connectionStatus: 'connected',
    balanceStatus: 'loaded',
    trustlineStatus: 'error',
    xlmBalance: '100',
    usdcBalance: null,
    sendAmount: '5',
    hasValidQuote: true,
    minReceived: '6.9300000',
    blockedByPolicy: false,
    quote: q,
    activeQuoteRequestId: 1,
    slippagePct: '1.0',
    nowMs: 1_005_000,
  });
  assert.equal(err.canPrepare, false);
  assert.equal(err.addTrustline, false);
  assert.equal(err.blockReason, 'trustline-unverified');

  const missingXlm = wd.evaluateSwapReadiness({
    direction: 'XLM_TO_USDC',
    connectionStatus: 'connected',
    balanceStatus: 'loaded',
    trustlineStatus: 'missing',
    xlmBalance: '100',
    usdcBalance: null,
    sendAmount: '5',
    hasValidQuote: true,
    minReceived: '6.9300000',
    blockedByPolicy: false,
    quote: q,
    activeQuoteRequestId: 1,
    slippagePct: '1.0',
    nowMs: 1_005_000,
  });
  assert.equal(missingXlm.canPrepare, true);
  assert.equal(missingXlm.addTrustline, true);

  const missingUsdc = wd.evaluateSwapReadiness({
    direction: 'USDC_TO_XLM',
    connectionStatus: 'connected',
    balanceStatus: 'loaded',
    trustlineStatus: 'missing',
    xlmBalance: '100',
    usdcBalance: null,
    sendAmount: '5',
    hasValidQuote: true,
    minReceived: '3.5000000',
    blockedByPolicy: false,
    quote: makeQuote({ direction: 'USDC_TO_XLM', destinationAmount: '3.5000000' }),
    activeQuoteRequestId: 1,
    slippagePct: '1.0',
    nowMs: 1_005_000,
  });
  assert.equal(missingUsdc.canPrepare, false);
  assert.equal(missingUsdc.addTrustline, false);
  assert.equal(missingUsdc.blockReason, 'trustline-missing');
});

test('27. Zero preparation calls across every blocked quotation/wallet state', async () => {
  let calls = 0;
  const blockedInputs = [
    { quote: null },
    { quote: makeQuote({ sourceAmount: '9.0000000' }) },
    { quote: makeQuote({ direction: 'USDC_TO_XLM' }) },
    { quote: makeQuote({ usdcIssuer: OTHER_ISSUER }) },
    { quote: makeQuote({ quotedAtMs: 1_000_000, expiresAtMs: 1_001_000 }) },
    { quote: makeQuote(), activeQuoteRequestId: 99 },
    { quote: makeQuote(), isQuoteLoading: true },
    { quote: makeQuote(), quoteError: 'network down' },
    { quote: makeQuote(), slippagePct: '0' },
    { quote: makeQuote(), blockedByPolicy: true },
    { quote: makeQuote(), trustlineStatus: 'error' },
    { quote: makeQuote(), balanceStatus: 'loading' },
    { quote: makeQuote(), isSubmitting: true },
  ];

  for (const ov of blockedInputs) {
    const r = wd.evaluateSwapReadiness({
      direction: 'XLM_TO_USDC',
      connectionStatus: 'connected',
      balanceStatus: 'loaded',
      trustlineStatus: 'active',
      xlmBalance: '100',
      usdcBalance: '50',
      sendAmount: '5',
      hasValidQuote: Boolean(ov.quote),
      minReceived: '6.9300000',
      blockedByPolicy: false,
      activeQuoteRequestId: 1,
      slippagePct: '1.0',
      nowMs: 1_005_000,
      ...ov,
    });
    assert.equal(r.canPrepare, false);
    const res = await wd.runGuardedSwapPreparation({
      readiness: r,
      direction: 'XLM_TO_USDC',
      sendAmount: '5',
      destMin: '6.9300000',
      path: [OLD_HOP],
      onBlocked: () => {},
      prepareAndExecute: async () => { calls += 1; },
    });
    assert.equal(res, null);
  }
  assert.equal(calls, 0);
});

test('28. Component integration: real LiveDefiWorkbench.tsx renders blocked submit button when quote is missing/stale', () => {
  let executeCalls = 0;
  MOCK_STATE.wallet = connectedWallet({
    executeAction: async () => {
      executeCalls += 1;
      return { hash: 'd'.repeat(64), ledger: 1 };
    },
  });

  // Render real LiveDefiWorkbench TSX component via React SSR with connected wallet and no quote yet
  const html = renderToStaticMarkup(React.createElement(workbenchMod.LiveDefiWorkbench));
  assert.match(html, /Policy-Gated Stellar DEX Swap/);
  assert.match(html, /data-tour="defi-swap-btn"[^>]*disabled=""/);
  assert.doesNotMatch(html, /Min received:/);
  assert.doesNotMatch(html, /Hops:/);
  assert.equal(executeCalls, 0);

  // Also verify LiveDefiWorkbench delegates submission & quote lifecycle directly to createDefiSwapController
  const src = read('apps/dashboard/src/components/workbenches/LiveDefiWorkbench.tsx');
  assert.ok(src.includes('createDefiSwapController('));
  assert.ok(src.includes('controllerRef.current?.submitSwap('));
  assert.doesNotMatch(src, /Number\(quote\.destinationAmount\)\s*\*\s*slipFactor/);
  assert.doesNotMatch(src, /hasUsdcTrustline/);
});
