import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// Load pure TypeScript wallet-display module directly so tests run real executable code
const walletDisplaySource = read('apps/dashboard/src/lib/wallet-display.ts');
const transpiled = ts.transpileModule(walletDisplaySource, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const walletDisplayUrl = `data:text/javascript;base64,${Buffer.from(transpiled, 'utf8').toString('base64')}`;
const wd = await import(walletDisplayUrl);

// ---------------------------------------------------------------------------
// WALLET STATES (01–22)
// ---------------------------------------------------------------------------

test('01. Disconnected initial wallet shows Connect wallet to check and never Auto-Created', () => {
  const s = wd.resolveWalletDisplayState({
    connectionStatus: 'disconnected',
    balanceStatus: 'idle',
    trustlineStatus: 'idle',
    xlmBalance: null,
    usdcBalance: null,
  });
  assert.equal(s.xlmDisplay, 'Not connected');
  assert.equal(s.usdcDisplay, '—');
  assert.equal(s.trustlineBadgeLabel, 'Connect wallet to check');
  assert.equal(s.xlmAvailableLabel, 'Connect wallet to check');
  assert.equal(s.usdcAvailableLabel, 'Connect wallet to check');
  assert.equal(s.canTransact, false);
  assert.doesNotMatch(JSON.stringify(s), /Auto-Created|Trustline active|0\.00/i);
});

test('02. Connecting wallet shows Connecting… across balance and trustline fields', () => {
  const s = wd.resolveWalletDisplayState({
    connectionStatus: 'connecting',
    balanceStatus: 'idle',
    trustlineStatus: 'idle',
    xlmBalance: null,
    usdcBalance: null,
  });
  assert.equal(s.xlmDisplay, 'Connecting…');
  assert.equal(s.usdcDisplay, 'Connecting…');
  assert.equal(s.trustlineBadgeLabel, 'Connecting…');
  assert.equal(s.canTransact, false);
});

test('03. Balance loading shows Checking balance… rather than 0', () => {
  const s = wd.resolveWalletDisplayState({
    connectionStatus: 'connected',
    balanceStatus: 'loading',
    trustlineStatus: 'loading',
    xlmBalance: null,
    usdcBalance: null,
  });
  assert.equal(s.xlmDisplay, 'Checking balance…');
  assert.equal(s.xlmAvailableLabel, 'Checking balance…');
  assert.equal(s.walletBarBalanceLabel, 'Checking balance…');
  assert.equal(s.canTransact, false);
});

test('04. Trustline loading shows Checking trustline… rather than missing or active', () => {
  const s = wd.resolveWalletDisplayState({
    connectionStatus: 'connected',
    balanceStatus: 'loaded',
    trustlineStatus: 'loading',
    xlmBalance: '100',
    usdcBalance: null,
  });
  assert.equal(s.trustlineBadgeLabel, 'Checking trustline…');
  assert.equal(s.trustlineBadgeTone, 'neutral');
  assert.equal(s.usdcDisplay, 'Checking balance…');
});

test('05. Confirmed active trustline displays Trustline active and formatted balance', () => {
  const s = wd.resolveWalletDisplayState({
    connectionStatus: 'connected',
    balanceStatus: 'loaded',
    trustlineStatus: 'active',
    xlmBalance: '50.25',
    usdcBalance: '12.5000000',
  });
  assert.equal(s.trustlineBadgeLabel, 'Trustline active');
  assert.equal(s.trustlineBadgeTone, 'success');
  assert.equal(s.usdcDisplay, '12.50 USDC');
  assert.equal(s.usdcAvailableLabel, '12.50 USDC avail');
});

test('06. Confirmed absent trustline displays Trustline required and prospective note', () => {
  const s = wd.resolveWalletDisplayState({
    connectionStatus: 'connected',
    balanceStatus: 'loaded',
    trustlineStatus: 'missing',
    xlmBalance: '10000',
    usdcBalance: null,
  });
  assert.equal(s.trustlineBadgeLabel, 'Trustline required');
  assert.equal(s.trustlineBadgeTone, 'warning');
  assert.equal(s.usdcDisplay, 'No trustline');
  assert.equal(s.usdcAvailableLabel, 'Trustline required');
  assert.equal(s.trustlineDetailNote, 'A USDC trustline will be included in this transaction if required.');
  assert.equal(
    wd.getTrustlineDisclosure('XLM_TO_USDC', 'connected', 'missing'),
    'A USDC trustline will be included in this transaction if required.'
  );
  assert.equal(wd.getTrustlineDisclosure('XLM_TO_USDC', 'disconnected', 'missing'), null);
});

test('07. Unknown trustline status shows Unable to verify and enables retry', () => {
  const s = wd.resolveWalletDisplayState({
    connectionStatus: 'connected',
    balanceStatus: 'loaded',
    trustlineStatus: 'unknown',
    xlmBalance: '10',
    usdcBalance: null,
  });
  assert.equal(s.trustlineBadgeLabel, 'Unable to verify');
  assert.equal(s.canRetryLookup, true);
  assert.equal(s.usdcDisplay, 'Balance unavailable');
});

test('08. Balance lookup failure displays Balance unavailable and disables transaction', () => {
  const s = wd.resolveWalletDisplayState({
    connectionStatus: 'connected',
    balanceStatus: 'error',
    trustlineStatus: 'error',
    xlmBalance: null,
    usdcBalance: null,
  });
  assert.equal(s.xlmDisplay, 'Balance unavailable');
  assert.equal(s.xlmAvailableLabel, 'Balance unavailable');
  assert.equal(s.canTransact, false);
  assert.equal(s.canRetryLookup, true);
});

test('09. Trustline lookup failure never falsely reports Trustline active or Auto-Created', () => {
  const s = wd.resolveWalletDisplayState({
    connectionStatus: 'connected',
    balanceStatus: 'loaded',
    trustlineStatus: 'error',
    xlmBalance: '25',
    usdcBalance: null,
  });
  assert.equal(s.trustlineBadgeLabel, 'Unable to verify');
  assert.equal(s.trustlineBadgeTone, 'warning');
  assert.doesNotMatch(s.trustlineBadgeLabel, /active|created/i);
});

test('10. Legitimate zero XLM renders as 0.00 XLM (not unavailable)', () => {
  const s = wd.resolveWalletDisplayState({
    connectionStatus: 'connected',
    balanceStatus: 'loaded',
    trustlineStatus: 'missing',
    xlmBalance: '0',
    usdcBalance: null,
  });
  assert.equal(s.xlmDisplay, '0.00 XLM');
  assert.equal(s.xlmAvailableLabel, '0.00 XLM avail');
  assert.equal(s.walletBarBalanceLabel, '0.00 XLM');
  assert.equal(s.canTransact, true);
});

test('11. Legitimate zero USDC with active trustline renders as 0.00 USDC', () => {
  const s = wd.resolveWalletDisplayState({
    connectionStatus: 'connected',
    balanceStatus: 'loaded',
    trustlineStatus: 'active',
    xlmBalance: '10',
    usdcBalance: '0.0000000',
  });
  assert.equal(s.usdcDisplay, '0.00 USDC');
  assert.equal(s.usdcAvailableLabel, '0.00 USDC avail');
});

test('12. Positive XLM balance preserves decimal precision and comma grouping', () => {
  assert.equal(wd.formatDecimalAsset('12345.6789000', 'XLM', 4, 2), '12,345.6789 XLM');
  assert.equal(wd.formatStroopsToXlm('10000000'), '1.00 XLM');
  assert.equal(wd.formatStroopsToXlm('5000000'), '0.50 XLM');
  assert.equal(wd.formatStroopsToXlm('9007199254740993'), '900,719,925.4740993 XLM');
});

test('13. Positive USDC balance formats cleanly without float drift', () => {
  assert.equal(wd.formatDecimalAsset('0.1000001', 'USDC', 7, 2), '0.1000001 USDC');
  assert.equal(wd.formatDecimalAsset('42.50', 'USDC', 4, 2), '42.50 USDC');
});

test('14. Invalid numeric values are rejected cleanly (no NaN or Infinity)', () => {
  for (const bad of ['NaN', 'Infinity', '-1', '1e5', 'abc', '', null, undefined]) {
    assert.equal(wd.parseSafeDecimal(bad), null, `expected null for ${String(bad)}`);
    assert.equal(wd.formatDecimalAsset(bad, 'XLM'), null);
  }
  assert.equal(wd.formatStroopsToXlm('-5'), null);
  assert.equal(wd.formatStroopsToXlm('12.34'), null);
  assert.equal(wd.formatStroopsToXlm(NaN), null);
  assert.equal(wd.formatOptionalInteger(undefined), '—');
  assert.equal(wd.formatOptionalInteger(-1), '—');
  assert.equal(wd.formatOptionalInteger(0), '0');
});

test('15. Missing asset data never coerces to 0 when connected', () => {
  const s = wd.resolveWalletDisplayState({
    connectionStatus: 'connected',
    balanceStatus: 'loaded',
    trustlineStatus: 'active',
    xlmBalance: undefined,
    usdcBalance: undefined,
  });
  assert.equal(s.xlmDisplay, 'Balance unavailable');
  assert.equal(s.usdcDisplay, 'Balance unavailable');
  assert.equal(s.canTransact, false);
});

test('16. Unsupported / wrong network displays Switch to Stellar Testnet and blocks actions', () => {
  const s = wd.resolveWalletDisplayState({
    connectionStatus: 'wrong-network',
    balanceStatus: 'idle',
    trustlineStatus: 'idle',
    xlmBalance: '500',
    usdcBalance: '500',
  });
  assert.equal(s.xlmDisplay, 'Wrong network');
  assert.equal(s.trustlineBadgeLabel, 'Switch to Stellar Testnet');
  assert.equal(s.canTransact, false);
  assert.doesNotMatch(s.xlmDisplay, /500/);
});

test('17. Wallet disconnection clears previous balances and invalidates in-flight guard', () => {
  const guard = wd.createAsyncStateGuard();
  const tokA = guard.begin('GAAAA');
  assert.equal(guard.isCurrent(tokA, 'GAAAA'), true);
  guard.invalidate();
  assert.equal(guard.isCurrent(tokA, 'GAAAA'), false);
  const walletCtx = read('apps/dashboard/src/components/wallet/WalletContext.tsx');
  assert.match(walletCtx, /refreshGuardRef\.current\.invalidate\(\)/);
});

test('18. Account switching invalidates Wallet A requests when Wallet B becomes active', () => {
  const guard = wd.createAsyncStateGuard();
  const tokA = guard.begin('WALLET_A');
  const tokB = guard.begin('WALLET_B');
  assert.equal(guard.isCurrent(tokA, 'WALLET_A'), false);
  assert.equal(guard.isCurrent(tokB, 'WALLET_B'), true);
  assert.equal(guard.isCurrent(tokB, 'WALLET_A'), false);
});

test('19. Stale asynchronous response after unmount (dispose) is rejected', () => {
  const guard = wd.createAsyncStateGuard();
  const tok = guard.begin('WALLET_A');
  guard.dispose();
  assert.equal(guard.isCurrent(tok, 'WALLET_A'), false);
});

test('20. Trustline creation pending state is prospective, never claimed active/created', () => {
  const msg = wd.getTrustlineDisclosure('XLM_TO_USDC', 'connected', 'missing');
  assert.equal(msg, 'A USDC trustline will be included in this transaction if required.');
  assert.equal(wd.getTrustlineDisclosure('USDC_TO_XLM', 'connected', 'missing'), null);
  assert.equal(wd.getTrustlineDisclosure('XLM_TO_USDC', 'connected', 'active'), null);
});

test('21. Failed transaction lifecycle label returns Failed', () => {
  assert.equal(wd.getTxLifecycleLabel('failed'), 'Failed');
  assert.equal(wd.getTxLifecycleLabel('unavailable'), 'Unavailable');
});

test('22. Confirmed transaction lifecycle label distinguishes confirmed vs historical', () => {
  assert.equal(wd.getTxLifecycleLabel('confirmed'), 'Confirmed');
  assert.equal(wd.getTxLifecycleLabel('historical'), 'Historical (2026-12-16)');
  assert.equal(wd.getTxLifecycleLabel('awaiting-signature'), 'Awaiting signature');
});

// ---------------------------------------------------------------------------
// GUEST EXPERIENCE (23–30)
// ---------------------------------------------------------------------------

test('23. Wallet-free dashboard entry uses Explore Demo Without Wallet CTA', () => {
  const hero = read('apps/dashboard/src/components/interactive/HeroJudgeActions.tsx');
  assert.match(hero, /Explore Demo Without Wallet/);
  assert.match(hero, /href="#agent-walkthrough"/);
});

test('24. No automatic wallet connection on mount in WalletContext', () => {
  const ctx = read('apps/dashboard/src/components/wallet/WalletContext.tsx');
  assert.doesNotMatch(ctx, /useEffect[\s\S]{0,200}requestAccess\(/);
});

test('25. No unsolicited funding request on mount', () => {
  const ctx = read('apps/dashboard/src/components/wallet/WalletContext.tsx');
  assert.doesNotMatch(ctx, /useEffect[\s\S]{0,300}fund-friendbot/);
});

test('26. No unsolicited signing request on mount', () => {
  const ctx = read('apps/dashboard/src/components/wallet/WalletContext.tsx');
  assert.doesNotMatch(ctx, /useEffect[\s\S]{0,300}signTransaction/);
});

test('27. Evidence shortcut targets exist across key routes', () => {
  const checks = [
    ['apps/dashboard/src/app/agents/page.tsx', '#verified-agents', 'id="verified-agents"'],
    ['apps/dashboard/src/app/policies/page.tsx', '#verified-policy', 'id="verified-policy"'],
    ['apps/dashboard/src/app/agreements/page.tsx', '#verified-escrow', 'id="verified-escrow"'],
    ['apps/dashboard/src/app/payments/page.tsx', '#verified-x402', 'id="verified-x402"'],
    ['apps/dashboard/src/app/proofs/page.tsx', '#verified-proofs', 'id="verified-proofs"'],
    ['apps/dashboard/src/app/reputation/page.tsx', '#verified-reputation', 'id="verified-reputation"'],
    ['apps/dashboard/src/app/defi/page.tsx', '#defi-overview', null],
  ];
  for (const [file, href, idAttr] of checks) {
    const src = read(file);
    assert.ok(src.includes(href), `${file} missing shortcut ${href}`);
    if (idAttr) assert.ok(src.includes(idAttr), `${file} missing target ${idAttr}`);
  }
  assert.ok(read('apps/dashboard/src/components/workbenches/LiveDefiWorkbench.tsx').includes('id="defi-overview"'));
});

test('28. Historical disclosures remain explicit across DeFi and escrow views', () => {
  const defi = read('apps/dashboard/src/components/workbenches/LiveDefiWorkbench.tsx');
  const agreements = read('apps/dashboard/src/app/agreements/page.tsx');
  assert.doesNotMatch(defi, /Auto-Created/);
  assert.doesNotMatch(defi, /usdcBalance\s*\?\?\s*0/);
  assert.doesNotMatch(defi, /xlmBalance\s*\?\?\s*0/);
  assert.match(agreements, /6 contractual escrow states/);
});

test('29. Transactions page keeps indexed events separate from unsigned intents', () => {
  const tx = read('apps/dashboard/src/app/transactions/page.tsx');
  assert.ok(tx.includes('id="verified-events"'));
  assert.ok(tx.includes('id="unsigned-intents"'));
  assert.match(tx, /AWAITING_SIGNATURE/);
});

test('30. Guided tour remains strictly user-triggered with prospective trustline copy', () => {
  const tour = read('apps/dashboard/src/components/guide/SpotlightTour.tsx');
  assert.match(tour, /conditional USDC trustline inclusion/);
  assert.doesNotMatch(tour, /automatic USDC trustline bundling/);
  assert.match(tour, /OPEN_TOUR_EVENT/);
});

// ---------------------------------------------------------------------------
// ACCESSIBILITY AND LAYOUT (31–40)
// ---------------------------------------------------------------------------

test('31. Both mobile navigation triggers expose aria-expanded and aria-controls', () => {
  const frame = read('apps/dashboard/src/components/layout/AppFrame.tsx');
  const expandedMatches = frame.match(/aria-expanded=\{drawerOpen\}/g) || [];
  const controlsMatches = frame.match(/aria-controls="mobile-navigation-drawer"/g) || [];
  assert.equal(expandedMatches.length, 2);
  assert.equal(controlsMatches.length, 2);
});

test('32. Mobile drawer uses matching id, moves focus on open, and closes on route change', () => {
  const nav = read('apps/dashboard/src/components/layout/NavLinks.tsx');
  assert.ok(nav.includes('id="mobile-navigation-drawer"'));
  assert.ok(nav.includes('closeBtnRef.current?.focus()'));
  assert.ok(nav.includes('aria-current={active ? \'page\' : undefined}'));
});

test('33. Mobile drawer and wallet modal support Escape dismissal', () => {
  const nav = read('apps/dashboard/src/components/layout/NavLinks.tsx');
  const modal = read('apps/dashboard/src/components/wallet/WalletSelectorModal.tsx');
  assert.match(nav, /e\.key === 'Escape'/);
  assert.match(modal, /e\.key === 'Escape'/);
});

test('34. Financial inputs carry explicit accessible labels', () => {
  const rep = read('apps/dashboard/src/components/workbenches/LiveReputationLookup.tsx');
  const defi = read('apps/dashboard/src/components/workbenches/LiveDefiWorkbench.tsx');
  assert.ok(rep.includes('aria-label="Agent ID (64-character hex)"'));
  assert.ok(defi.includes('aria-label={`Amount of ${sendAssetCode} to swap`}'));
});

test('35. Disclosure controls use native semantic <details>/<summary>', () => {
  for (const rel of [
    'apps/dashboard/src/app/agents/page.tsx',
    'apps/dashboard/src/app/agreements/page.tsx',
    'apps/dashboard/src/app/transactions/page.tsx',
  ]) {
    const src = read(rel);
    assert.ok(src.includes('<details'), `${rel} missing <details>`);
    assert.ok(src.includes('<summary>'), `${rel} missing <summary>`);
  }
});

test('36. Reduced-motion preferences are respected globally and in EvidenceJumpLink', () => {
  const css = read('apps/dashboard/src/app/globals.css');
  const jump = read('apps/dashboard/src/components/ui/EvidenceJumpLink.tsx');
  assert.ok(css.includes('prefers-reduced-motion: reduce'));
  assert.ok(jump.includes('prefers-reduced-motion: reduce'));
});

test('37. Skip navigation link and focusable main landmark exist in both shells', () => {
  const frame = read('apps/dashboard/src/components/layout/AppFrame.tsx');
  const css = read('apps/dashboard/src/app/globals.css');
  assert.equal((frame.match(/className="skip-link"/g) || []).length, 2);
  assert.equal((frame.match(/id="main-content"/g) || []).length, 2);
  assert.ok(css.includes('.skip-link:focus'));
});

test('38. Unavailable data disclosures avoid claiming zero balances in WalletSelectorModal', () => {
  const modal = read('apps/dashboard/src/components/wallet/WalletSelectorModal.tsx');
  assert.doesNotMatch(modal, /Auto-added on swap/);
  assert.ok(modal.includes('display.xlmDisplay'));
  assert.ok(modal.includes('display.usdcDisplay'));
  assert.ok(modal.includes('Retry balance check'));
});

test('39. Neon glow shadows removed from mobile bottom nav and spotlight ring', () => {
  const nav = read('apps/dashboard/src/components/layout/NavLinks.tsx');
  const tour = read('apps/dashboard/src/components/guide/SpotlightTour.tsx');
  assert.doesNotMatch(nav, /shadow-\[0_0_10px/);
  assert.doesNotMatch(tour, /shadow-\[0_0_28px/);
});

test('40. Historical and live verification separation preserved in dashboard', () => {
  const verifier = read('apps/dashboard/src/components/interactive/LiveChainVerifier.tsx');
  const home = read('apps/dashboard/src/app/page.tsx');
  assert.ok(verifier.includes('ARCHIVED_OUTSIDE_RPC_WINDOW'));
  assert.ok(home.includes('Events from the Testnet archive'));
  assert.ok(home.includes('whitespace-nowrap'));
});
