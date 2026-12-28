'use client';

import React from 'react';
import { Loader2, LogOut, Sparkles, Wallet } from 'lucide-react';
import { FreighterModal } from '@/components/wallet/FreighterModal';
import { useWallet } from '@/components/wallet/WalletContext';

export function WalletBar() {
  const {
    publicKey,
    mode,
    xlmBalance,
    connecting,
    walletError,
    freighterModalState,
    sessionTxs,
    connectFreighter,
    createBrowserTestnetWallet,
    fundActiveWallet,
    disconnect,
    clearError,
  } = useWallet();

  const needsFunding =
    publicKey &&
    mode === 'freighter' &&
    xlmBalance !== null &&
    Number(xlmBalance) === 0;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {walletError && !freighterModalState ? (
          <button
            type="button"
            onClick={clearError}
            title={walletError}
            className="max-w-xs truncate rounded-md border border-rose-800/80 bg-rose-950/60 px-2.5 py-1 text-[11px] text-rose-200"
          >
            {walletError}
          </button>
        ) : null}

        {publicKey ? (
          <div className="flex flex-wrap items-center gap-1.5 rounded-full border border-emerald-800/80 bg-emerald-950/40 px-3 py-1 text-xs">
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
            <span className="font-mono text-emerald-200">
              {publicKey.slice(0, 4)}…{publicKey.slice(-4)}
            </span>
            <span className="text-slate-400">·</span>
            <span className="font-mono text-slate-100">
              {xlmBalance
                ? `${Number(xlmBalance).toLocaleString(undefined, { maximumFractionDigits: 2 })} XLM`
                : '—'}
            </span>
            {mode === 'freighter' ? (
              <span className="hidden rounded bg-indigo-900/70 px-1.5 py-0.5 text-[10px] font-medium text-indigo-200 sm:inline">
                Freighter
              </span>
            ) : (
              <span className="hidden rounded bg-sky-900/60 px-1.5 py-0.5 text-[10px] font-medium text-sky-200 sm:inline">
                Testnet
              </span>
            )}
            {needsFunding ? (
              <button
                type="button"
                disabled={connecting}
                onClick={() => void fundActiveWallet()}
                className="rounded-full bg-amber-500/90 px-2 py-0.5 text-[10px] font-semibold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-60"
              >
                {connecting ? 'Funding…' : 'Fund Testnet XLM'}
              </button>
            ) : null}
            {sessionTxs.length > 0 ? (
              <span className="rounded bg-indigo-900/70 px-1.5 py-0.5 font-mono text-[10px] text-indigo-200">
                {sessionTxs.length} tx
              </span>
            ) : null}
            <button
              type="button"
              onClick={disconnect}
              aria-label="Disconnect wallet"
              title="Disconnect wallet"
              className="ml-1 text-slate-400 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              disabled={connecting}
              onClick={() => void createBrowserTestnetWallet()}
              className="inline-flex items-center gap-1.5 rounded-full bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60"
            >
              {connecting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {connecting ? 'Connecting…' : '1-Click Testnet Wallet'}
            </button>
            <button
              type="button"
              disabled={connecting}
              onClick={() => void connectFreighter()}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500 hover:text-white disabled:opacity-60"
            >
              <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
              Freighter
            </button>
          </>
        )}
      </div>
      <FreighterModal />
    </>
  );
}
