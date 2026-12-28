'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Compass, ExternalLink, ShieldCheck, Wallet } from 'lucide-react';
import { triggerGuidedTour } from '@/components/guide/SpotlightTour';
import { useWallet } from '@/components/wallet/WalletContext';

export function HeroJudgeActions() {
  const { publicKey, openWalletSelector } = useWallet();

  return (
    <div className="mt-8 space-y-4">
      <div className="flex flex-wrap gap-3">
        <a
          href="#agent-walkthrough"
          data-tour="explore-demo"
          className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-sky-500/20 transition-colors hover:bg-sky-400"
        >
          Explore Demo Without Wallet
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </a>

        <button
          type="button"
          data-tour="connect-wallet-hero"
          onClick={openWalletSelector}
          className="inline-flex items-center gap-2 rounded-xl border border-indigo-500/70 bg-indigo-950/50 px-5 py-3 text-sm font-semibold text-indigo-100 transition-colors hover:border-indigo-400 hover:bg-indigo-900/50"
        >
          <Wallet className="h-4 w-4 text-indigo-300" aria-hidden="true" />
          {publicKey ? 'Manage Wallet' : 'Connect Wallet'}
        </button>

        <a
          href="#live-verifier"
          data-tour="verify-chain"
          className="inline-flex items-center gap-2 rounded-xl border border-emerald-600/70 bg-emerald-950/45 px-5 py-3 text-sm font-semibold text-emerald-100 transition-colors hover:bg-emerald-900/50"
        >
          <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          Verify On-Chain
        </a>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-300">
        <Link href="/agreements" className="transition-colors hover:text-sky-300">
          Live Escrow Studio →
        </Link>
        <Link href="/agents" className="transition-colors hover:text-sky-300">
          Register Agent →
        </Link>
        <button
          type="button"
          onClick={triggerGuidedTour}
          className="inline-flex items-center gap-1.5 text-sky-300 transition-colors hover:text-sky-200"
        >
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          Take a Guided Tour
        </button>
        <a
          href="https://github.com/itzsoftwaredevops-sys/orbit-trust"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-slate-400 transition-colors hover:text-white"
        >
          GitHub
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
