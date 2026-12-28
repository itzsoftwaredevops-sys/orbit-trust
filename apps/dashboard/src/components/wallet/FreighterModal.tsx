'use client';

import React, { useEffect } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { useWallet } from '@/components/wallet/WalletContext';

export function FreighterModal() {
  const {
    freighterModalState,
    freighterNetworkName,
    walletError,
    connecting,
    closeFreighterModal,
    connectFreighter,
    createBrowserTestnetWallet,
  } = useWallet();

  useEffect(() => {
    if (!freighterModalState) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeFreighterModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [freighterModalState, closeFreighterModal]);

  if (!freighterModalState) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="freighter-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeFreighterModal();
      }}
    >
      <div className="relative w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#0b1222] p-6 shadow-2xl shadow-black/80">
        <button
          type="button"
          onClick={closeFreighterModal}
          aria-label="Close wallet dialog"
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="mb-4 flex items-center gap-3">
          <img
            src="/brand/orbit-icon.png"
            alt="ORBIT TRUST"
            width={40}
            height={40}
            className="h-10 w-10 rounded-xl object-cover ring-1 ring-sky-500/40"
          />
          <div>
            <h2 id="freighter-modal-title" className="text-base font-semibold text-white">
              {freighterModalState === 'not-installed'
                ? 'Install Freighter Wallet'
                : freighterModalState === 'wrong-network'
                  ? 'Switch Freighter to Testnet'
                  : 'Freighter Connection Issue'}
            </h2>
            <p className="text-xs text-slate-400">
              Non-custodial Stellar wallet connection
            </p>
          </div>
        </div>

        {freighterModalState === 'not-installed' ? (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-300">
              The Freighter browser extension was not detected in this browser. Install
              Freighter, unlock your wallet, then click{' '}
              <strong className="text-white">Connect Now</strong> to approve ORBIT TRUST and
              return automatically.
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
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-100 transition-colors hover:border-sky-500 hover:text-white disabled:opacity-60"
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
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-700/70 bg-indigo-950/40 px-4 py-2 text-xs font-medium text-indigo-200 transition-colors hover:bg-indigo-900/50 disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Or Use 1-Click Testnet Wallet (Friendbot XLM)
              </button>
            </div>
          </div>
        ) : null}

        {freighterModalState === 'wrong-network' ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-700/70 bg-amber-950/35 p-3 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
              <div>
                Freighter is currently connected to{' '}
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
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60"
            >
              {connecting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              )}
              Retry Freighter Connection
            </button>
          </div>
        ) : null}

        {freighterModalState === 'error' ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-rose-800/80 bg-rose-950/40 p-3 text-xs leading-relaxed text-rose-200">
              {walletError ?? 'Freighter declined or cancelled the connection request.'}
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={connecting}
                onClick={() => void connectFreighter()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60"
              >
                {connecting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                )}
                Try Again
              </button>
              <button
                type="button"
                disabled={connecting}
                onClick={() => void createBrowserTestnetWallet()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:border-sky-500 disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Use 1-Click Testnet Wallet
              </button>
            </div>
          </div>
        ) : null}

        <p className="mt-5 border-t border-slate-800/80 pt-3 text-center text-[11px] text-slate-500">
          Multi-wallet support (Velo, Lobstr, Albedo, xBull) coming in a future update.
        </p>
      </div>
    </div>
  );
}
