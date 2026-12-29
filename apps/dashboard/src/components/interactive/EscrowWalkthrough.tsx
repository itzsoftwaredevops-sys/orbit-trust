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
  const [selectedIdx, setSelectedIdx] = useState(0);
  const active = steps[selectedIdx] ?? steps[0];

  if (!active) return null;

  return (
    <section id="agent-walkthrough" className="walk mt-8">
      <div className="walk-heading">
        <div>
          <h2>Follow an agent purchase</h2>
          <p>ResearchBot hires DataAgent. See what each contract checks before funds move.</p>
        </div>
        <span>
          Step {selectedIdx + 1} of {steps.length}
        </span>
      </div>
      <div className="steps" role="group" aria-label="Purchase stages">
        {steps.map((step, idx) => (
          <button
            key={step.id}
            type="button"
            aria-pressed={idx === selectedIdx}
            onClick={() => setSelectedIdx(idx)}
          >
            <span>0{step.number}</span>
            {step.shortTitle}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="step-detail">
        <div className="min-w-0 lg:col-span-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-slate-100">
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
            What the rule prevents
          </div>
          <p className="mt-1.5 leading-relaxed text-amber-100/85">{active.attackBlocked}</p>
          <div className="mt-2 inline-flex items-center gap-1 rounded border border-emerald-800/70 bg-emerald-950/50 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
            <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
            {active.errorCode}
          </div>
        </div>
      </div>
      <div className="step-actions">
        <button
          type="button"
          disabled={selectedIdx === 0}
          onClick={() => setSelectedIdx(selectedIdx - 1)}
        >
          ← Previous
        </button>
        {selectedIdx < steps.length - 1 ? (
          <button type="button" onClick={() => setSelectedIdx(selectedIdx + 1)}>
            Next · {steps[selectedIdx + 1]?.shortTitle} →
          </button>
        ) : (
          <a href="#live-verifier">Verify on Stellar →</a>
        )}
      </div>
    </section>
  );
}
