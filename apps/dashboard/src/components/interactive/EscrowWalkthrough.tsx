'use client';

import React, { useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { Badge, StellarExplorerLink } from '@/components/ui/Primitives';

export interface WalkthroughStep {
  id: string;
  number: number;
  shortTitle: string;
  title: string;
  contract: string;
  enforcementLayer: string;
  summary: string;
  attackBlocked: string;
  errorCode: string;
  txHash?: string | null;
  ledger?: number | string | null;
  amountLabel?: string | null;
}

export function EscrowWalkthrough({ steps }: { steps: WalkthroughStep[] }) {
  const [selectedIdx, setSelectedIdx] = useState(2); // Default to 1.0 XLM Escrow highlight
  const active = steps[selectedIdx] ?? steps[0];

  if (!active) return null;

  return (
    <section
      id="agent-walkthrough"
      className="mt-6 min-w-0 max-w-full rounded-xl border border-slate-800 bg-[#0d1424] p-5 shadow-sm"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Interactive Agent-to-Agent Trust Flow (ResearchBot → DataAgent)
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Click any stage to inspect the enforcing Soroban contract, verified Testnet transaction,
            and adversarial attack blocked on-chain.
          </p>
        </div>
        <Badge tone="indigo">7-Stage Protocol Walkthrough</Badge>
      </div>

      <div className="flex flex-wrap gap-2">
        {steps.map((step, idx) => {
          const isActive = idx === selectedIdx;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                isActive
                  ? 'border-sky-500 bg-sky-500/20 text-sky-100'
                  : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600 hover:text-white'
              }`}
            >
              <span
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] ${
                  isActive ? 'bg-sky-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {step.number}
              </span>
              <span className="[overflow-wrap:anywhere]">{step.shortTitle}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 grid gap-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-100">
              {active.number}. {active.title}
            </h3>
            <Badge tone="info">{active.contract}</Badge>
            {active.amountLabel ? <Badge tone="success">{active.amountLabel}</Badge> : null}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">{active.summary}</p>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="text-slate-500">Enforcement: </span>
              <span className="font-mono text-slate-200">{active.enforcementLayer}</span>
            </div>
            <div>
              <span className="text-slate-500">Ledger: </span>
              <span className="font-mono text-slate-200">{active.ledger ?? '—'}</span>
            </div>
            {active.txHash ? (
              <StellarExplorerLink type="tx" value={active.txHash} />
            ) : (
              <span className="font-mono text-slate-500">Tx unavailable</span>
            )}
          </div>
        </div>

        <div className="min-w-0 rounded-lg border border-amber-900/60 bg-amber-950/25 p-3.5 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-amber-200">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            Adversarial Check Verified
          </div>
          <p className="mt-1.5 leading-relaxed text-amber-100/85">{active.attackBlocked}</p>
          <div className="mt-2 inline-flex items-center gap-1 rounded border border-emerald-800/70 bg-emerald-950/50 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
            <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
            Blocked: {active.errorCode}
          </div>
        </div>
      </div>
    </section>
  );
}
