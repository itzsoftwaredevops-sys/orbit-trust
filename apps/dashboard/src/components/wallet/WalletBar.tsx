'use client';

import React from 'react';
import { ChevronDown, Loader2, Wallet } from 'lucide-react';
import { WalletSelectorModal } from '@/components/wallet/WalletSelectorModal';
import { useWallet } from '@/components/wallet/WalletContext';
import { resolveWalletDisplayState } from '@/lib/wallet-display';

export function WalletBar() {
  const {
    publicKey,
    mode,
    xlmBalance,
    usdcBalance,
    connectionStatus,
    balanceStatus,
    trustlineStatus,
    connecting,
    sessionTxs,
    openWalletSelector,
  } = useWallet();

  const display = resolveWalletDisplayState({
    connectionStatus,
    balanceStatus,
    trustlineStatus,
    xlmBalance,
    usdcBalance,
  });

  return (
    <>
      <div className="flex items-center gap-2">
        {publicKey ? (
          <button
            type="button"
            data-tour="connect-wallet"
            onClick={openWalletSelector}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-700/80 bg-emerald-950/45 px-2.5 py-1.5 text-xs transition-colors hover:border-emerald-400 sm:px-3"
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
            <span className="font-mono text-emerald-200">
              {publicKey.slice(0, 4)}…{publicKey.slice(-4)}
            </span>
            <span className="hidden text-slate-500 sm:inline">·</span>
            <span
              className="hidden font-mono tabular-nums text-slate-100 sm:inline"
              title={display.walletBarBalanceLabel === 'Balance unavailable' ? 'Balance unavailable' : undefined}
            >
              {display.walletBarBalanceLabel}
            </span>
            {mode === 'freighter' ? (
              <span className="hidden rounded bg-indigo-900/70 px-1.5 py-0.5 text-[10px] font-medium text-indigo-200 md:inline">
                Freighter
              </span>
            ) : (
              <span className="hidden rounded bg-sky-900/60 px-1.5 py-0.5 text-[10px] font-medium text-sky-200 md:inline">
                Testnet
              </span>
            )}
            {sessionTxs.length > 0 ? (
              <span className="hidden rounded bg-indigo-900/70 px-1.5 py-0.5 font-mono text-[10px] text-indigo-200 md:inline">
                {sessionTxs.length} tx
              </span>
            ) : null}
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            data-tour="connect-wallet"
            disabled={connecting}
            onClick={openWalletSelector}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-sky-500 px-2.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60 min-[375px]:px-3 sm:px-3.5"
          >
            {connecting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="sm:hidden">{connecting ? 'Wait…' : 'Connect'}</span>
            <span className="hidden sm:inline">
              {connecting ? 'Connecting…' : 'Connect Wallet'}
            </span>
          </button>
        )}
      </div>
      <WalletSelectorModal />
    </>
  );
}
