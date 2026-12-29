'use client';

import React, { useState } from 'react';
import { Award, Loader2, Search } from 'lucide-react';
import { Badge, StellarExplorerLink } from '@/components/ui/Primitives';
import { formatOptionalInteger, formatStroopsToXlm } from '@/lib/wallet-display';

const DATA_AGENT_ID = '081ea8e930f815fa380360993555c337359dc19b009dc5735870ce2510f176c2';

type OnChainSummary = {
  total_records?: number;
  completions?: number;
  settlements?: number;
  disputes?: number;
  resolved_for_buyer?: number;
  resolved_for_provider?: number;
  refunds?: number;
  cancellations?: number;
  failures?: number;
  total_settled_amount?: string;
};

export function LiveReputationLookup() {
  const [agentId, setAgentId] = useState(DATA_AGENT_ID);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ contractId: string; agentIdHex: string; summary: OnChainSummary } | null>(null);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const r = await fetch(`/api/soroban/reputation?agentId=${encodeURIComponent(agentId.trim())}`, {
        cache: 'no-store',
      });
      const j = (await r.json()) as {
        ok: boolean;
        data?: { contractId: string; agentIdHex: string; summary: OnChainSummary };
        error?: { message?: string };
      };
      if (!j.ok || !j.data) throw new Error(j.error?.message ?? 'Lookup failed');
      setResult(j.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to query ReputationRegistry');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mb-6 min-w-0 max-w-full rounded-xl border border-slate-800 bg-surface p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Award className="h-4 w-4 text-indigo-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-100">
              Look up an agent
            </h2>
            <Badge tone="success">Direct Soroban Simulation</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Queries <code className="font-mono text-indigo-300">ReputationRegistry.get_agent_reputation</code>{' '}
            directly on Stellar Testnet (pre-filled with DataAgent).
          </p>
        </div>
      </div>

      <form onSubmit={handleLookup} className="flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          required
          aria-label="Agent ID (64-character hex)"
          value={agentId}
          onChange={(e) => setAgentId(e.target.value)}
          placeholder="64-character hex agent ID"
          className="w-full min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-xs text-sky-300"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-indigo-400 disabled:opacity-60 sm:w-auto"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Search className="h-3.5 w-3.5" aria-hidden="true" />}
          {loading ? 'Reading On-Chain…' : 'Read On-Chain Summary'}
        </button>
      </form>

      {error ? (
        <div role="alert" className="mt-3 rounded-lg border border-rose-800/80 bg-rose-950/40 px-3.5 py-2 text-xs text-rose-200">
          {error}
        </div>
      ) : null}

      {result ? (
        <div className="mt-4 space-y-3 rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-emerald-300">Live Soroban Contract State</span>
            <StellarExplorerLink type="contract" value={result.contractId} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <div className="text-slate-400">Total Records</div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-sky-300">
                {formatOptionalInteger(result.summary.total_records)}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Completions</div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-emerald-300">
                {formatOptionalInteger(result.summary.completions)}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Settlements</div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-emerald-300">
                {formatOptionalInteger(result.summary.settlements)}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Resolved (Provider)</div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-indigo-300">
                {formatOptionalInteger(result.summary.resolved_for_provider)}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Total Settled</div>
              <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-amber-300">
                {formatStroopsToXlm(result.summary.total_settled_amount, 2, 7) ?? 'Unavailable'}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
