'use client';

import React, { useState } from 'react';
import { CheckCircle2, Clock, ExternalLink, Loader2, ShieldCheck, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/Primitives';

type VerifyResponse = {
  ok: boolean;
  verifiedAt: string;
  stellarRpc: {
    reachable: boolean;
    status: string;
    latestLedger: number | null;
    oldestLedger: number | null;
    ledgerRetentionWindow: number | null;
    protocolVersion: number | null;
    passphrase: string | null;
    latencyMs: number | null;
    error: string | null;
  };
  apiStack: {
    reachable: boolean;
    database: string | null;
    network: string | null;
    latencyMs: number | null;
    contractCount: number | null;
    indexedEvents: number | null;
    confirmedReputationRecords: number | null;
    error: string | null;
  };
  transactions: Array<{
    id: string;
    label: string;
    contract: string;
    hash: string;
    expectedLedger: number;
    rpcStatus: string;
    ledger: number | null;
    explorerUrl: string;
  }>;
};

export function LiveChainVerifier() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runCheck() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/verify-chain', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as VerifyResponse;
      setResult(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Live verification request failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      id="live-verifier"
      className="mt-6 min-w-0 max-w-full rounded-xl border border-sky-900/70 bg-gradient-to-br from-[#0d1424] via-[#0c162b] to-[#0a1220] p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-sky-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-100">
              Live Independent Verification Console
            </h2>
            <Badge tone="info">Real Soroban RPC · Zero Mocks</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Executes live read-only JSON-RPC probes against{' '}
            <code className="font-mono text-sky-300">soroban-testnet.stellar.org</code> and the
            hosted read-only API + Neon snapshot in real time.
          </p>
        </div>
        <button
          type="button"
          onClick={runCheck}
          disabled={loading}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-sky-500/70 bg-sky-500/20 px-4 py-2 text-xs font-semibold text-sky-100 transition-colors hover:bg-sky-500/30 disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Probing Testnet…
            </>
          ) : (
            <>
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Run Live Testnet Verification
            </>
          )}
        </button>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-rose-800/80 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200"
        >
          Probe failed: {error}
        </div>
      ) : null}

      {result ? (
        <div className="mt-4 space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="min-w-0 rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-100">Stellar Testnet RPC</span>
                <Badge tone={result.stellarRpc.reachable ? 'success' : 'danger'}>
                  {result.stellarRpc.reachable
                    ? `${result.stellarRpc.status} · ${result.stellarRpc.latencyMs}ms`
                    : 'UNAVAILABLE'}
                </Badge>
              </div>
              {result.stellarRpc.reachable ? (
                <dl className="mt-2.5 space-y-1 text-slate-400">
                  <div className="flex flex-wrap justify-between gap-2">
                    <dt>Protocol Version</dt>
                    <dd className="font-mono text-slate-200">
                      Protocol {result.stellarRpc.protocolVersion}
                    </dd>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2">
                    <dt>Latest Ledger</dt>
                    <dd className="font-mono text-emerald-300">
                      {result.stellarRpc.latestLedger?.toLocaleString()}
                    </dd>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2">
                    <dt>RPC Retention Window</dt>
                    <dd className="font-mono text-slate-300">
                      {result.stellarRpc.oldestLedger?.toLocaleString()} –{' '}
                      {result.stellarRpc.latestLedger?.toLocaleString()}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-2 text-rose-300">{result.stellarRpc.error}</p>
              )}
            </div>

            <div className="min-w-0 rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-100">Read-Only API + Neon DB</span>
                <Badge tone={result.apiStack.reachable ? 'success' : 'danger'}>
                  {result.apiStack.reachable
                    ? `${result.apiStack.database ?? 'ok'} · ${result.apiStack.latencyMs}ms`
                    : 'UNAVAILABLE'}
                </Badge>
              </div>
              {result.apiStack.reachable ? (
                <dl className="mt-2.5 space-y-1 text-slate-400">
                  <div className="flex flex-wrap justify-between gap-2">
                    <dt>Contracts in Manifest</dt>
                    <dd className="font-mono text-slate-200">
                      {result.apiStack.contractCount ?? '—'}
                    </dd>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2">
                    <dt>Indexed Events</dt>
                    <dd className="font-mono text-sky-300">
                      {result.apiStack.indexedEvents ?? '—'}
                    </dd>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2">
                    <dt>Confirmed Reputation Records</dt>
                    <dd className="font-mono text-indigo-300">
                      {result.apiStack.confirmedReputationRecords ?? '—'}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-2 text-rose-300">{result.apiStack.error}</p>
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/50">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="px-3 py-2 font-medium">Milestone</th>
                  <th className="px-3 py-2 font-medium">Ledger</th>
                  <th className="px-3 py-2 font-medium">Live RPC Status</th>
                  <th className="px-3 py-2 font-medium">Explorer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {result.transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="px-3 py-2 font-medium text-slate-200">
                      {tx.label}
                      <span className="ml-1.5 font-normal text-slate-500">({tx.contract})</span>
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-400">{tx.expectedLedger}</td>
                    <td className="px-3 py-2">
                      {tx.rpcStatus === 'SUCCESS' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          RPC SUCCESS
                        </span>
                      ) : tx.rpcStatus === 'AGED_OUT_OF_RPC_WINDOW' ? (
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          Archived past rolling RPC window
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-300">
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          {tx.rpcStatus}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <a
                        href={tx.explorerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-sky-400 hover:text-sky-300 hover:underline"
                      >
                        {tx.hash.slice(0, 8)}...{tx.hash.slice(-6)}
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-[11px] text-slate-400">
            Probed at <span className="font-mono text-slate-300">{result.verifiedAt}</span>.
            Soroban RPC retains only a rolling recent ledger window; historical Testnet transactions
            older than <span className="font-mono">oldestLedger</span> are honestly reported as
            archived past the RPC window and linked to Stellar Expert + checked-in Phase 9 RPC
            reconciliation receipts.
          </p>
        </div>
      ) : null}
    </section>
  );
}
