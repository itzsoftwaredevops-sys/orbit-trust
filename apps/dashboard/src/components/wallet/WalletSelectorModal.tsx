'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  LogOut,
  RefreshCw,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { useWallet } from '@/components/wallet/WalletContext';
import { resolveWalletDisplayState } from '@/lib/wallet-display';

export function WalletSelectorModal() {
  const {
    publicKey,
    mode,
    xlmBalance,
    usdcBalance,
    connectionStatus,
    balanceStatus,
    trustlineStatus,
    connecting,
    walletError,
    freighterDetected,
    freighterModalState,
    freighterNetworkName,
    walletSelectorOpen,
    closeWalletSelector,
    closeFreighterModal,
    connectFreighter,
    createBrowserTestnetWallet,
    fundActiveWallet,
    refreshBalance,
    disconnect,
  } = useWallet();

  const display = resolveWalletDisplayState({
    connectionStatus,
    balanceStatus,
    trustlineStatus,
    xlmBalance,
    usdcBalance,
  });

  const [mounted, setMounted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showSwitchList, setShowSwitchList] = useState(false);

  const isOpen = walletSelectorOpen || freighterModalState !== null;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setShowSwitchList(false);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeWalletSelector();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, closeWalletSelector]);

  if (!mounted || !isOpen) return null;

  const isFreighterState = freighterModalState !== null;
  const isAccountView = Boolean(publicKey) && !showSwitchList && !isFreighterState;

  async function handleCopyAddress() {
    if (!publicKey) return;
    try {
      await navigator.clipboard.writeText(publicKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallet-modal-title"
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/75 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeWalletSelector();
      }}
    >
      <div className="relative w-full max-w-md rounded-t-3xl border border-slate-700/80 bg-surface p-5 pb-7 shadow-black/80 sm:rounded-2xl sm:p-6">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-700 sm:hidden" aria-hidden="true" />

        <button
          type="button"
          onClick={closeWalletSelector}
          aria-label="Close wallet dialog"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="mb-5 flex items-center gap-3 pr-8">
          {showSwitchList || isFreighterState ? (
            <button
              type="button"
              onClick={() => {
                setShowSwitchList(false);
                closeFreighterModal();
              }}
              aria-label="Back"
              className="rounded-lg border border-slate-800 bg-slate-900/70 p-1.5 text-slate-300 hover:border-sky-500/50 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <img
              src="/brand/orbit-icon.png"
              alt="ORBIT TRUST"
              width={40}
              height={40}
              className="h-10 w-10 rounded-xl object-cover ring-1 ring-sky-500/40"
            />
          )}
          <div>
            <h2 id="wallet-modal-title" className="text-base font-semibold text-white">
              {isFreighterState
                ? freighterModalState === 'not-installed'
                  ? 'Install Freighter Wallet'
                  : freighterModalState === 'wrong-network'
                    ? 'Switch Freighter to Testnet'
                    : 'Freighter Connection Issue'
                : isAccountView
                  ? 'Connected Wallet'
                  : 'Connect a Stellar Wallet'}
            </h2>
            <p className="text-xs text-slate-400">
              {isAccountView
                ? mode === 'freighter'
                  ? 'Freighter · Stellar Testnet (No real monetary value)'
                  : 'Testnet Demo Wallet · Non-custodial'
                : 'Stellar Testnet · Protocol 30 · No real monetary value'}
            </p>
          </div>
        </div>

        {/* View B — Guided Freighter States */}
        {isFreighterState ? (
          <div className="space-y-4">
            {freighterModalState === 'not-installed' ? (
              <>
                <p className="text-xs leading-relaxed text-slate-300">
                  The Freighter extension was not detected in this browser. Install Freighter,
                  unlock your wallet, then click{' '}
                  <strong className="text-white">I Installed It — Connect Now</strong> to approve
                  ORBIT TRUST and return automatically.
                </p>
                <div className="flex flex-col gap-2.5">
                  <a
                    href="https://www.freighter.app/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400"
                  >
                    Install Freighter Wallet
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    disabled={connecting}
                    onClick={() => void connectFreighter()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-100 hover:border-sky-500 disabled:opacity-60"
                  >
                    {connecting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    I Installed It — Connect Now
                  </button>
                  <button
                    type="button"
                    disabled={connecting}
                    onClick={() => void createBrowserTestnetWallet()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-700/70 bg-indigo-950/40 px-4 py-2 text-xs font-medium text-indigo-200 hover:bg-indigo-900/50 disabled:opacity-60"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Create Testnet Demo Wallet
                  </button>
                </div>
              </>
            ) : null}

            {freighterModalState === 'wrong-network' ? (
              <>
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-700/70 bg-amber-950/35 p-3 text-xs text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                  <div>
                    Freighter is currently on{' '}
                    <strong className="text-white">{freighterNetworkName ?? 'a non-Testnet network'}</strong>.
                    ORBIT TRUST strictly enforces <strong>Stellar Testnet</strong> to keep real funds safe.
                  </div>
                </div>
                <ol className="list-decimal space-y-1.5 pl-5 text-xs text-slate-300">
                  <li>Open the Freighter extension in your browser toolbar.</li>
                  <li>
                    Go to <strong className="text-white">Settings → Network</strong>.
                  </li>
                  <li>
                    Select <strong className="text-sky-300">Testnet</strong>, then retry below.
                  </li>
                </ol>
                <button
                  type="button"
                  disabled={connecting}
                  onClick={() => void connectFreighter()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60"
                >
                  {connecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  )}
                  Retry Freighter Connection
                </button>
              </>
            ) : null}

            {freighterModalState === 'error' ? (
              <>
                <div className="rounded-xl border border-rose-800/80 bg-rose-950/40 p-3 text-xs leading-relaxed text-rose-200">
                  {walletError ?? 'Freighter declined or cancelled the connection request.'}
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={connecting}
                    onClick={() => void connectFreighter()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    Try Again
                  </button>
                  <button
                    type="button"
                    disabled={connecting}
                    onClick={() => void createBrowserTestnetWallet()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:border-sky-500 disabled:opacity-60"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Create Testnet Demo Wallet
                  </button>
                </div>
              </>
            ) : null}
          </div>
        ) : isAccountView && publicKey ? (
          /* View C — Connected Account Sheet */
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span>Stellar Address</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-950/70 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                  Testnet
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <code className="min-w-0 truncate font-mono text-xs text-sky-200">{publicKey}</code>
                <button
                  type="button"
                  onClick={() => void handleCopyAddress()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-200 hover:border-sky-500 hover:text-white"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                <div className="text-[11px] text-slate-400">Testnet XLM Balance</div>
                <div className="mt-1 font-mono text-base font-semibold tabular-nums text-white">
                  {display.xlmDisplay}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                <div className="text-[11px] text-slate-400">USDC (Testnet)</div>
                <div className="mt-1 font-mono text-base font-semibold tabular-nums text-sky-300">
                  {display.usdcDisplay}
                </div>
                {display.trustlineDetailNote ? (
                  <div className="mt-0.5 text-[10px] text-slate-400">{display.trustlineDetailNote}</div>
                ) : null}
              </div>
            </div>
            {display.canRetryLookup ? (
              <button
                type="button"
                onClick={() => void refreshBalance()}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-sky-300 hover:border-sky-500"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry balance check
              </button>
            ) : null}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={connecting}
                onClick={() => void fundActiveWallet()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60"
              >
                {connecting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Request Testnet Demo Funds (Friendbot)
              </button>
              <a
                href={`https://stellar.expert/explorer/testnet/account/${publicKey}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:border-sky-500 hover:text-white"
              >
                View on Stellar Expert
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowSwitchList(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-500"
                >
                  <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                  Switch Wallet
                </button>
                <button
                  type="button"
                  onClick={disconnect}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-900/80 bg-rose-950/35 px-3 py-2 text-xs font-medium text-rose-200 hover:bg-rose-950/70"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Disconnect
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* View A — Choose a Wallet */
          <div className="space-y-3">
            {/* 1. Freighter Wallet (primary) */}
            <button
              type="button"
              disabled={connecting}
              onClick={() => void connectFreighter()}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-indigo-500/60 bg-indigo-950/35 p-3.5 text-left transition-colors hover:border-sky-400 hover:bg-indigo-950/55 disabled:opacity-60"
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-400/50 bg-indigo-500/20 text-indigo-200">
                  <Wallet className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <div className="text-sm font-semibold text-white">Freighter Wallet</div>
                  <div className="text-[11px] text-slate-300">
                    Install or connect your Freighter extension
                  </div>
                </div>
              </div>
              {connecting ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-sky-400" aria-hidden="true" />
              ) : freighterDetected ? (
                <span className="shrink-0 rounded-full border border-emerald-700/80 bg-emerald-950/60 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                  Detected
                </span>
              ) : (
                <span className="shrink-0 rounded-full border border-sky-700/80 bg-sky-950/60 px-2 py-0.5 text-[10px] font-medium text-sky-200">
                  Install Freighter
                </span>
              )}
            </button>

            {/* 2. Create Testnet Demo Wallet */}
            <button
              type="button"
              disabled={connecting}
              onClick={() => void createBrowserTestnetWallet()}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-800 bg-surface p-3.5 text-left transition-colors hover:border-sky-400 disabled:opacity-60"
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-500/50 bg-sky-500/15 text-sky-300">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <div className="text-sm font-semibold text-white">
                    Create Testnet Demo Wallet
                  </div>
                  <div className="text-[11px] text-slate-300">
                    Temporary Stellar Testnet wallet using demonstration funds. Testnet XLM has no
                    real-world monetary value.
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-sky-600/70 bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                Demo
              </span>
            </button>

            {/* 3. Other Wallets — Coming Soon */}
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/40 p-3.5 opacity-80">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-300">Other Wallets</div>
                <span className="shrink-0 rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-400">
                  Coming Soon
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Velo · Lobstr · Albedo · xBull — coming in the next wallet update.
              </p>
            </div>
          </div>
        )}

        <p className="mt-4 border-t border-slate-800/80 pt-3 text-center text-[11px] leading-relaxed text-slate-500">
          Testnet XLM for demonstration purposes only. No real-world monetary value. Stellar Testnet
          may reset periodically and faucet funding may be temporarily unavailable.
        </p>
      </div>
    </div>,
    document.body
  );
}
