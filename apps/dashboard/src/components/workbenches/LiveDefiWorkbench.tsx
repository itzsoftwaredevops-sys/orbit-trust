'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownUp,
  ArrowLeftRight,
  CheckCircle2,
  Droplets,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useWallet } from '@/components/wallet/WalletContext';
import { Badge, StellarExplorerLink } from '@/components/ui/Primitives';
import {
  SUPPORTED_SLIPPAGE_PCTS,
  evaluateSwapPolicyCap,
  evaluateSwapReadiness,
  formatDecimalAsset,
  getTrustlineDisclosure,
  resolveWalletDisplayState,
  runGuardedSwapPreparation,
  validateSwapQuote,
} from '@/lib/wallet-display';
import {
  createDefiSwapController,
  type DefiSwapControllerState,
} from '@/lib/defi-swap-controller';

const TRUST_ESCROW_CONTRACT = 'CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX';
const QUICK_AMOUNTS = ['1', '5', '10', '25'];

export function LiveDefiWorkbench() {
  const {
    publicKey,
    xlmBalance,
    usdcBalance,
    connectionStatus,
    balanceStatus,
    trustlineStatus,
    connecting,
    onChainCounts,
    openWalletSelector,
    executeAction,
    refreshBalance,
  } = useWallet();

  const controllerRef = useRef<ReturnType<typeof createDefiSwapController> | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = createDefiSwapController();
  }

  const [swapState, setSwapState] = useState<DefiSwapControllerState>(() =>
    controllerRef.current!.getState()
  );

  useEffect(() => {
    const ctrl = createDefiSwapController({
      onStateChange: (next) => setSwapState(next),
    });
    controllerRef.current = ctrl;
    setSwapState(ctrl.getState());
    ctrl.start();
    return () => {
      ctrl.dispose();
    };
  }, []);

  const walletDisplay = resolveWalletDisplayState({
    connectionStatus,
    balanceStatus,
    trustlineStatus,
    xlmBalance,
    usdcBalance,
  });

  const walletSnapshot = {
    publicKey,
    connectionStatus,
    balanceStatus,
    trustlineStatus,
    xlmBalance,
    usdcBalance,
  };

  const quoteValidation = validateSwapQuote({
    quote: swapState.quote,
    expectedDirection: swapState.direction,
    expectedSourceAmount: swapState.amount,
    activeRequestId: swapState.quoteRequestId,
    isQuoteLoading: swapState.quoteLoading,
    quoteError: swapState.quoteError,
    slippagePct: swapState.slippagePct,
  });

  const { impliedXlmValue, blockedByPolicy } = evaluateSwapPolicyCap({
    direction: swapState.direction,
    sendAmount: swapState.amount,
    maxCapXlm: swapState.maxCapXlm,
    quoteValidation,
  });

  const swapReadiness = evaluateSwapReadiness({
    direction: swapState.direction,
    connectionStatus,
    balanceStatus,
    trustlineStatus,
    xlmBalance,
    usdcBalance,
    sendAmount: swapState.amount,
    hasValidQuote: quoteValidation.valid,
    minReceived: quoteValidation.snapshot?.minReceived ?? null,
    blockedByPolicy,
    policyCapXlm: swapState.maxCapXlm,
    isSubmitting: swapState.submitting,
    slippagePct: swapState.slippagePct,
    quoteValidation,
  });

  const derived = controllerRef.current.getDerivedState(walletSnapshot);
  const { sendAssetCode, recvAssetCode } = derived;
  const minReceived = quoteValidation.snapshot?.minReceived ?? null;
  const activeSnapshot = quoteValidation.valid ? quoteValidation.snapshot : null;

  const trustlineDisclosure = getTrustlineDisclosure(
    swapState.direction,
    connectionStatus,
    trustlineStatus
  );

  function handleSwap(e: React.FormEvent) {
    e.preventDefault();
    if (!publicKey) {
      openWalletSelector();
      return;
    }
    void runGuardedSwapPreparation({
      readiness: swapReadiness,
      direction: swapState.direction,
      sendAmount: swapState.amount,
      destMin: minReceived,
      path: activeSnapshot?.path ?? [],
      validatedSnapshot: activeSnapshot,
      recheckReadiness: () =>
        controllerRef.current
          ? controllerRef.current.getDerivedState(walletSnapshot).swapReadiness
          : swapReadiness,
      onBlocked: () => {
        void controllerRef.current?.submitSwap(walletSnapshot, {
          openWalletSelector,
          executeAction,
          refreshBalance,
        });
      },
      prepareAndExecute: () =>
        controllerRef.current!.submitSwap(walletSnapshot, {
          openWalletSelector,
          executeAction,
          refreshBalance,
        }),
    });
  }

  const formattedImpliedXlm =
    impliedXlmValue !== null ? formatDecimalAsset(impliedXlmValue, 'XLM', 2, 2) : null;
  const quoteIsUpdating =
    swapState.quoteLoading ||
    quoteValidation.reason === 'quote-updating' ||
    quoteValidation.reason === 'quote-superseded' ||
    quoteValidation.reason === 'quote-amount-mismatch' ||
    quoteValidation.reason === 'quote-direction-mismatch';

  return (
    <div className="space-y-6">
      {/* Portfolio & Treasury Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-surface p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
            <span>Wallet XLM Balance</span>
            <Badge tone="info">Native</Badge>
          </div>
          <div
            className="mt-2 font-mono text-2xl font-bold tabular-nums text-white"
            aria-live="polite"
          >
            {walletDisplay.xlmDisplay}
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>Stellar Testnet · No real monetary value</span>
            {walletDisplay.canRetryLookup ? (
              <button
                type="button"
                onClick={() => void refreshBalance()}
                className="inline-flex items-center gap-1 font-medium text-sky-300 hover:text-sky-200 hover:underline"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                Retry
              </button>
            ) : null}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>Testnet USDC Balance</span>
            <Badge tone={walletDisplay.trustlineBadgeTone}>
              {walletDisplay.trustlineBadgeLabel}
            </Badge>
          </div>
          <div
            className="mt-2 font-mono text-2xl font-bold tabular-nums text-sky-300"
            aria-live="polite"
          >
            {walletDisplay.usdcDisplay}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-500">
            Issuer: GBBD47…FLA5 (Circle Testnet)
          </div>
          {walletDisplay.trustlineDetailNote ? (
            <p className="mt-1 text-[11px] text-slate-400">{walletDisplay.trustlineDetailNote}</p>
          ) : null}
        </div>

        <div className="rounded-xl border border-slate-800 bg-surface p-4 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Escrow &amp; SDEX Status</span>
            <Badge tone="success">Live P30</Badge>
          </div>
          <div className="mt-2 font-mono text-lg font-semibold text-emerald-300">
            Ledger {onChainCounts.latestLedger ?? '—'}
          </div>
          <div className="mt-1">
            <StellarExplorerLink type="contract" value={TRUST_ESCROW_CONTRACT} />
          </div>
        </div>
      </div>

      {/* Main Grid: Policy-Gated Swap + Live AMM Pools */}
      <div className="grid gap-6 lg:grid-cols-5">
        {/* Swap Card */}
        <section className="rounded-2xl border border-slate-800 bg-surface p-5 lg:col-span-3">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <ArrowLeftRight className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <h2 className="text-base font-semibold text-white">
                  Policy-Gated Stellar DEX Swap
                </h2>
                <Badge tone="success">Real On-Chain SDEX</Badge>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Swaps directly on Stellar Testnet&apos;s native decentralized exchange using{' '}
                <code className="font-mono text-sky-300">pathPaymentStrictSend</code>.
              </p>
            </div>
            <button
              type="button"
              data-tour="defi-flip"
              onClick={() => controllerRef.current?.flipDirection()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-sky-200 transition-colors hover:border-sky-500"
            >
              <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
              Flip Pair
            </button>
          </div>

          <form onSubmit={handleSwap} className="space-y-4">
            {/* Pay Input */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span>You Pay</span>
                <span className="font-mono tabular-nums text-slate-300">
                  {sendAssetCode} ·{' '}
                  {swapState.direction === 'XLM_TO_USDC'
                    ? walletDisplay.xlmAvailableLabel
                    : walletDisplay.usdcAvailableLabel}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <input
                  type="number"
                  step="0.01"
                  min="0.1"
                  max="1000"
                  required
                  value={swapState.amount}
                  onChange={(e) => controllerRef.current?.setAmount(e.target.value)}
                  className="min-w-0 flex-1 bg-transparent font-mono text-2xl font-bold text-white outline-none"
                  aria-label={`Amount of ${sendAssetCode} to swap`}
                />
                <span className="shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm font-semibold text-sky-300">
                  {sendAssetCode}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {QUICK_AMOUNTS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => controllerRef.current?.setPresetAmount(preset)}
                    className={`rounded-md border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                      swapState.amount === preset
                        ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-600 hover:text-white'
                    }`}
                  >
                    {preset} {sendAssetCode}
                  </button>
                ))}
              </div>
            </div>

            {/* Receive Output */}
            <div data-tour="defi-quote" className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span>Estimated Receive (Live SDEX)</span>
                {quoteIsUpdating ? (
                  <span className="inline-flex items-center gap-1 text-sky-400" aria-live="polite">
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    Updating quote…
                  </span>
                ) : activeSnapshot ? (
                  <span className="font-mono text-emerald-300">
                    1 {sendAssetCode} ≈ {activeSnapshot.rate} {recvAssetCode}
                  </span>
                ) : quoteValidation.reason === 'quote-expired' || quoteValidation.reason === 'quote-failed' ? (
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.refreshQuote()}
                    className="inline-flex items-center gap-1 font-medium text-sky-300 hover:text-sky-200 hover:underline"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    Refresh quote
                  </button>
                ) : null}
              </div>
              <div className="mt-2 flex items-center gap-3">
                <div className="min-w-0 flex-1 font-mono text-2xl font-bold text-emerald-300" aria-live="polite">
                  {activeSnapshot ? Number(activeSnapshot.destinationAmount).toFixed(4) : '—'}
                </div>
                <span className="shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm font-semibold text-emerald-300">
                  {recvAssetCode}
                </span>
              </div>
              {swapState.quoteError ? (
                <p className="mt-2 text-xs text-amber-300">{swapState.quoteError}</p>
              ) : quoteValidation.reason === 'quote-expired' ? (
                <p className="mt-2 text-xs text-amber-300">{quoteValidation.message}</p>
              ) : activeSnapshot && minReceived ? (
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400">
                  <span>
                    Min received:{' '}
                    <strong className="font-mono text-slate-200">
                      {minReceived} {recvAssetCode}
                    </strong>
                  </span>
                  <span>Hops: {activeSnapshot.path.length}</span>
                  {trustlineDisclosure ? (
                    <span className="text-sky-300">{trustlineDisclosure}</span>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Agent Policy Guardrails */}
            <div data-tour="defi-policy" className="rounded-xl border border-indigo-800/60 bg-indigo-950/25 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-indigo-200">
                <ShieldCheck className="h-4 w-4 text-indigo-400" aria-hidden="true" />
                Agent DeFi Policy Guardrails (Client-Side Pre-Flight)
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs">
                  <span className="text-slate-400">Max Per-Swap Cap (XLM equiv.)</span>
                  <input
                    type="number"
                    min="0.5"
                    max="1000"
                    step="0.5"
                    value={swapState.maxCapXlm}
                    onChange={(e) => controllerRef.current?.setMaxCapXlm(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-slate-100"
                  />
                </label>
                <div className="text-xs">
                  <span className="text-slate-400">Max Slippage Tolerance</span>
                  <div className="mt-1 grid grid-cols-3 gap-1.5">
                    {SUPPORTED_SLIPPAGE_PCTS.map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => controllerRef.current?.setSlippagePct(pct)}
                        className={`rounded-lg border py-2 font-mono text-xs transition-colors ${
                          swapState.slippagePct === pct
                            ? 'border-indigo-400 bg-indigo-500/25 font-semibold text-indigo-100'
                            : 'border-slate-700 bg-slate-950/70 text-slate-400 hover:text-white'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {blockedByPolicy ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-800/80 bg-rose-950/45 px-3.5 py-2.5 text-xs text-rose-200"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                <span>
                  <strong>Blocked by Policy Guardrail:</strong> Swap value (~
                  {formattedImpliedXlm ?? '—'}) exceeds your configured cap of{' '}
                  {swapState.maxCapXlm} XLM. Lower the amount or raise the cap to proceed.
                </span>
              </div>
            ) : publicKey && !swapReadiness.canPrepare && swapReadiness.userMessage ? (
              <div
                role={swapReadiness.tone === 'warning' || swapReadiness.tone === 'danger' ? 'alert' : 'status'}
                aria-live="polite"
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                  swapReadiness.tone === 'warning' || swapReadiness.tone === 'danger'
                    ? 'border-amber-800/80 bg-amber-950/35 text-amber-100'
                    : 'border-slate-700 bg-slate-900/70 text-slate-300'
                }`}
              >
                <div className="flex min-w-0 items-start gap-2">
                  {swapReadiness.tone === 'warning' || swapReadiness.tone === 'danger' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                  ) : (
                    <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-sky-400" aria-hidden="true" />
                  )}
                  <span>{swapReadiness.userMessage}</span>
                </div>
                {swapReadiness.canRetryLookup ? (
                  <button
                    type="button"
                    onClick={() => void refreshBalance()}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-amber-500/50 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-200 transition-colors hover:bg-amber-500/20"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    Retry verification
                  </button>
                ) : swapReadiness.canRefreshQuote ? (
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.refreshQuote()}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-sky-500/50 bg-sky-500/10 px-2.5 py-1 text-[11px] font-medium text-sky-200 transition-colors hover:bg-sky-500/20"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    Refresh quote
                  </button>
                ) : null}
              </div>
            ) : null}

            <button
              type="submit"
              data-tour="defi-swap-btn"
              disabled={
                swapState.submitting ||
                connecting ||
                (Boolean(publicKey) && !swapReadiness.canPrepare)
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-55"
            >
              {!publicKey ? (
                <>
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                  Connect Wallet to Swap
                </>
              ) : swapState.submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Signing &amp; Executing on Stellar DEX…
                </>
              ) : (
                <>
                  <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                  Swap {swapState.amount || '0'} {sendAssetCode} → {recvAssetCode} Live
                </>
              )}
            </button>
          </form>

          {swapState.swapError ? (
            <div
              role="alert"
              className="mt-3 rounded-lg border border-rose-800/80 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200"
            >
              {swapState.swapError}
            </div>
          ) : null}

          {swapState.swapTx ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-800/70 bg-emerald-950/35 px-3.5 py-3 text-xs">
              <div className="flex items-center gap-2 text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Swapped {swapState.swapTx.sent} {swapState.swapTx.asset} for ≥{' '}
                  {Number(swapState.swapTx.minOut).toFixed(4)} {swapState.swapTx.outAsset} · Ledger{' '}
                  {swapState.swapTx.ledger ?? 'pending'}
                </span>
              </div>
              <StellarExplorerLink type="tx" value={swapState.swapTx.hash} />
            </div>
          ) : null}
        </section>

        {/* Live AMM Liquidity Pools */}
        <section id="defi-overview" tabIndex={-1} className="scroll-mt-24 rounded-2xl border border-slate-800 bg-surface p-5 outline-none lg:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Droplets className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-white">
                Live Testnet AMM Pools
              </h2>
            </div>
            <Badge tone="info">Horizon Live</Badge>
          </div>
          <p className="mb-4 text-xs text-slate-400">
            Real constant-product liquidity pools on Stellar Testnet. No fabricated APYs are displayed.
          </p>

          {swapState.pools.length > 0 ? (
            <div className="space-y-2.5">
              {swapState.pools.map((pool) => (
                <div
                  key={pool.id}
                  className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-100">
                      {pool.reserves.map((r) => r.asset).join(' / ')}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {pool.id.slice(0, 8)}…
                    </span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-2 gap-2 font-mono text-[11px] text-slate-300">
                    {pool.reserves.map((r, i) => (
                      <div key={i} className="truncate">
                        {Number(r.amount).toLocaleString(undefined, { maximumFractionDigits: 2 })}{' '}
                        <span className="text-slate-500">{r.asset}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 text-xs text-slate-400">
              {swapState.quoteLoading
                ? 'Loading live Testnet pools…'
                : 'Enter a valid swap amount to inspect live Testnet AMM reserves.'}
            </div>
          )}

          <div className="mt-4 rounded-xl border border-slate-800/80 bg-slate-950/40 p-3 text-[11px] leading-relaxed text-slate-400">
            <strong className="text-slate-200">Why DeFi fits ORBIT TRUST:</strong> autonomous
            agents often earn in one asset (e.g. XLM) and settle invoices or escrow in another
            (e.g. USDC). Combining native Stellar DEX execution with on-chain policy caps keeps
            treasury conversions non-custodial and auditable.
          </div>
        </section>
      </div>
    </div>
  );
}
