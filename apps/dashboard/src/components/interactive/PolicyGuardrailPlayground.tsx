'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/Primitives';

const MAX_PER_TX = 2.0;
const MAX_CUMULATIVE = 5.0;

type PolicyState = 'ACTIVE' | 'REVOKED' | 'EXPIRED';
type AssetChoice = 'XLM_SAC' | 'UNAPPROVED_TOKEN';
type CounterpartyChoice = 'DATA_AGENT' | 'UNKNOWN_AGENT';

interface Rejection {
  code: string;
  label: string;
}

export function PolicyGuardrailPlayground() {
  const [amount, setAmount] = useState(1.0);
  const [alreadySpent, setAlreadySpent] = useState(0.5);
  const [policyState, setPolicyState] = useState<PolicyState>('ACTIVE');
  const [asset, setAsset] = useState<AssetChoice>('XLM_SAC');
  const [counterparty, setCounterparty] = useState<CounterpartyChoice>('DATA_AGENT');

  const evaluation = useMemo(() => {
    const rejections: Rejection[] = [];
    if (policyState === 'REVOKED') {
      rejections.push({ code: 'Error #205', label: 'Policy revoked — cannot authorize spend' });
    }
    if (policyState === 'EXPIRED') {
      rejections.push({ code: 'Error #206', label: 'Policy expired past valid_until ledger time' });
    }
    if (asset !== 'XLM_SAC') {
      rejections.push({ code: 'Error #208', label: 'Asset not in policy allowed_asset restriction' });
    }
    if (counterparty !== 'DATA_AGENT') {
      rejections.push({ code: 'Error #209', label: 'Counterparty not on policy allowlist' });
    }
    if (amount > MAX_PER_TX + 1e-9) {
      rejections.push({
        code: 'Error #211',
        label: `Requested ${amount.toFixed(1)} XLM exceeds per-tx cap (${MAX_PER_TX.toFixed(1)} XLM)`,
      });
    }
    if (alreadySpent + amount > MAX_CUMULATIVE + 1e-9) {
      rejections.push({
        code: 'Error #212',
        label: `Cumulative ${(alreadySpent + amount).toFixed(1)} XLM exceeds quota (${MAX_CUMULATIVE.toFixed(1)} XLM)`,
      });
    }
    return { allowed: rejections.length === 0, rejections };
  }, [amount, alreadySpent, policyState, asset, counterparty]);

  function applyPreset(preset: 'escrow' | 'x402' | 'perTx' | 'quota' | 'revoked') {
    setAsset('XLM_SAC');
    setCounterparty('DATA_AGENT');
    if (preset === 'escrow') {
      setPolicyState('ACTIVE'); setAlreadySpent(0.0); setAmount(1.0);
    } else if (preset === 'x402') {
      setPolicyState('ACTIVE'); setAlreadySpent(1.0); setAmount(0.5);
    } else if (preset === 'perTx') {
      setPolicyState('ACTIVE'); setAlreadySpent(0.5); setAmount(2.5);
    } else if (preset === 'quota') {
      setPolicyState('ACTIVE'); setAlreadySpent(4.0); setAmount(1.5);
    } else {
      setPolicyState('REVOKED'); setAlreadySpent(0.5); setAmount(0.5);
    }
  }

  const usedPct = Math.min(100, (alreadySpent / MAX_CUMULATIVE) * 100);
  const reqPct = Math.min(100 - usedPct, (amount / MAX_CUMULATIVE) * 100);

  return (
    <section className="mt-6 min-w-0 max-w-full rounded-xl border border-indigo-900/70 bg-[#0d1424] p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Interactive PolicyManager Guardrail Simulator
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Test ResearchBot&apos;s exact real policy caps (2.0 XLM / tx · 5.0 XLM cumulative · XLM
            SAC) against edge cases and attack scenarios.
          </p>
        </div>
        <Badge tone="warning">Client-Side Mirror · On-Chain Authoritative</Badge>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {[
          { key: 'escrow', label: 'Valid 1.0 XLM Escrow' },
          { key: 'x402', label: 'Valid 0.5 XLM x402' },
          { key: 'perTx', label: 'Exceeds Per-Tx Cap' },
          { key: 'quota', label: 'Exceeds Cumulative Quota' },
          { key: 'revoked', label: 'Revoked Policy' },
        ].map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => applyPreset(p.key as 'escrow' | 'x402' | 'perTx' | 'quota' | 'revoked')}
            className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 transition-colors hover:border-sky-500 hover:text-white"
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4 rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-xs">
          <div>
            <div className="mb-1 flex justify-between">
              <label htmlFor="policy-amount" className="font-medium text-slate-200">
                Proposed Spend Amount
              </label>
              <span className="font-mono text-sky-300">
                {amount.toFixed(1)} XLM ({Math.round(amount * 1e7).toLocaleString()} stroops)
              </span>
            </div>
            <input
              id="policy-amount"
              type="range"
              min={0.1}
              max={5.0}
              step={0.1}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="w-full accent-sky-400"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between">
              <label htmlFor="policy-spent" className="font-medium text-slate-200">
                Already Spent / Reserved
              </label>
              <span className="font-mono text-slate-300">{alreadySpent.toFixed(1)} XLM</span>
            </div>
            <input
              id="policy-spent"
              type="range"
              min={0}
              max={5.0}
              step={0.5}
              value={alreadySpent}
              onChange={(e) => setAlreadySpent(Number(e.target.value))}
              className="w-full accent-indigo-400"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="text-slate-400">Policy State</span>
              <select
                value={policyState}
                onChange={(e) => setPolicyState(e.target.value as PolicyState)}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="REVOKED">REVOKED</option>
                <option value="EXPIRED">EXPIRED</option>
              </select>
            </label>

            <label className="block">
              <span className="text-slate-400">Asset</span>
              <select
                value={asset}
                onChange={(e) => setAsset(e.target.value as AssetChoice)}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
              >
                <option value="XLM_SAC">XLM SAC (Allowed)</option>
                <option value="UNAPPROVED_TOKEN">Other Token</option>
              </select>
            </label>

            <label className="block">
              <span className="text-slate-400">Counterparty</span>
              <select
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value as CounterpartyChoice)}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100"
              >
                <option value="DATA_AGENT">DataAgent (Allowed)</option>
                <option value="UNKNOWN_AGENT">Unlisted Agent</option>
              </select>
            </label>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-xs">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-400">Simulated PolicyManager Verdict</span>
              {evaluation.allowed ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-800 bg-emerald-950/60 px-3 py-1 font-semibold text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  AUTHORIZED
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-800 bg-rose-950/60 px-3 py-1 font-semibold text-rose-300">
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  REJECTED ON-CHAIN
                </span>
              )}
            </div>

            <div className="mt-4">
              <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                <span>Cumulative Quota Usage</span>
                <span className="font-mono">
                  {(alreadySpent + amount).toFixed(1)} / {MAX_CUMULATIVE.toFixed(1)} XLM
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-800">
                <div className="bg-indigo-500 transition-all" style={{ width: `${usedPct}%` }} />
                <div
                  className={`transition-all ${evaluation.allowed ? 'bg-emerald-400' : 'bg-rose-500'}`}
                  style={{ width: `${reqPct}%` }}
                />
              </div>
            </div>

            {evaluation.rejections.length > 0 ? (
              <ul className="mt-4 space-y-1.5">
                {evaluation.rejections.map((r) => (
                  <li
                    key={r.code}
                    className="flex items-start gap-2 rounded border border-rose-900/60 bg-rose-950/30 px-2.5 py-1.5 text-rose-200"
                  >
                    <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      <code className="font-mono font-semibold">{r.code}:</code> {r.label}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded border border-emerald-900/60 bg-emerald-950/25 px-3 py-2 text-emerald-200">
                Within per-transaction cap, cumulative quota, asset allowlist, and counterparty
                restriction. Ready for Soroban authorization and TrustEscrow reservation.
              </p>
            )}
          </div>

          <p className="mt-4 text-[11px] text-slate-400">
            Deterministic client-side mirror of <code>PolicyManager</code> contract rules (error
            codes match <code>contracts/policy_manager</code>). Final financial enforcement executes
            exclusively on-chain in Soroban.
          </p>
        </div>
      </div>
    </section>
  );
}
