'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/Primitives';
import type { ChainVerificationReport, VerificationState } from '@/lib/chain-verifier';

function StateBadge({ state }: { state: VerificationState }) {
  switch (state) {
    case 'VERIFIED_LIVE':
      return (
        <span
          aria-label="Verification status: Verified Live"
          className="inline-flex items-center gap-1 rounded-full border border-emerald-700/80 bg-emerald-950/60 px-2 py-0.5 text-[11px] font-medium text-emerald-300"
        >
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          Verified Live
        </span>
      );
    case 'VERIFIED_CONTRACT_STATE':
      return (
        <span
          aria-label="Verification status: Verified Contract State"
          className="inline-flex items-center gap-1 rounded-full border border-sky-700/80 bg-sky-950/60 px-2 py-0.5 text-[11px] font-medium text-sky-200"
        >
          <Database className="h-3 w-3" aria-hidden="true" />
          Verified Contract State
        </span>
      );
    case 'PARTIALLY_VERIFIED':
      return (
        <span
          aria-label="Verification status: Partially Verified"
          className="inline-flex items-center gap-1 rounded-full border border-amber-700/80 bg-amber-950/50 px-2 py-0.5 text-[11px] font-medium text-amber-200"
        >
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          Partially Verified
        </span>
      );
    case 'ARCHIVED_OUTSIDE_RPC_WINDOW':
      return (
        <span
          aria-label="Verification status: Archived outside RPC window"
          className="inline-flex items-center gap-1 rounded-full border border-amber-700/80 bg-amber-950/45 px-2 py-0.5 text-[11px] font-medium text-amber-200"
        >
          <Clock className="h-3 w-3" aria-hidden="true" />
          Archived (outside RPC window)
        </span>
      );
    case 'LEDGER_MISMATCH':
      return (
        <span
          aria-label="Verification status: Ledger Mismatch"
          className="inline-flex items-center gap-1 rounded-full border border-rose-700/80 bg-rose-950/55 px-2 py-0.5 text-[11px] font-medium text-rose-200"
        >
          <XCircle className="h-3 w-3" aria-hidden="true" />
          Ledger Mismatch
        </span>
      );
    case 'NETWORK_UNHEALTHY':
      return (
        <span
          aria-label="Verification status: Network Unhealthy"
          className="inline-flex items-center gap-1 rounded-full border border-amber-700/80 bg-amber-950/55 px-2 py-0.5 text-[11px] font-medium text-amber-200"
        >
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          Network Unhealthy
        </span>
      );
    case 'NETWORK_UNAVAILABLE':
      return (
        <span
          aria-label="Verification status: RPC Unavailable"
          className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-slate-300"
        >
          <AlertTriangle className="h-3 w-3 text-amber-400" aria-hidden="true" />
          RPC Unavailable
        </span>
      );
    case 'NETWORK_MISMATCH':
      return (
        <span
          aria-label="Verification status: Network Mismatch"
          className="inline-flex items-center gap-1 rounded-full border border-rose-700/80 bg-rose-950/50 px-2 py-0.5 text-[11px] font-medium text-rose-200"
        >
          <XCircle className="h-3 w-3" aria-hidden="true" />
          Network Mismatch
        </span>
      );
    case 'FAILED':
      return (
        <span
          aria-label="Verification status: Transaction Failed"
          className="inline-flex items-center gap-1 rounded-full border border-rose-700/80 bg-rose-950/50 px-2 py-0.5 text-[11px] font-medium text-rose-200"
        >
          <XCircle className="h-3 w-3" aria-hidden="true" />
          Transaction Failed
        </span>
      );
    case 'NOT_FOUND':
      return (
        <span
          aria-label="Verification status: Not Found in Window"
          className="inline-flex items-center gap-1 rounded-full border border-rose-700/80 bg-rose-950/50 px-2 py-0.5 text-[11px] font-medium text-rose-200"
        >
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          Not Found in Window
        </span>
      );
    case 'LOOKUP_ERROR':
      return (
        <span
          aria-label="Verification status: Lookup Error"
          className="inline-flex items-center gap-1 rounded-full border border-amber-700/80 bg-amber-950/45 px-2 py-0.5 text-[11px] font-medium text-amber-200"
        >
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          Lookup Error
        </span>
      );
    default:
      return (
        <span
          aria-label="Verification status: Unverified"
          className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-slate-300"
        >
          Unverified
        </span>
      );
  }
}

function CopyHashButton({ hash }: { hash: string }) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(hash);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // gracefully ignore unavailable clipboard
    }
  }

  return (
    <button
      type="button"
      onClick={() => void onCopy()}
      aria-label={`Copy transaction hash ${hash.slice(0, 8)}`}
      title="Copy full transaction hash"
      className="inline-flex items-center rounded p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-sky-300"
    >
      {copied ? (
        <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
      ) : (
        <Copy className="h-3 w-3" aria-hidden="true" />
      )}
    </button>
  );
}

export function LiveChainVerifier() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ChainVerificationReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runCheck(force = false) {
    setLoading(true);
    setError(null);
    try {
      const url = force ? '/api/verify-chain?force=1' : '/api/verify-chain';
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as ChainVerificationReport;
      setResult(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Live verification request failed');
    } finally {
      setLoading(false);
    }
  }

  const meta = result?.recentActivityMeta;
  const contractList = result?.contractState.contracts ?? [];
  const rpcHealthy = result?.stellarRpc.state === 'VERIFIED_LIVE';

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
            <Badge tone="info">Read-Only Soroban RPC · Zero Mocks</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Independently verifies Stellar Testnet health, recent ORBIT TRUST contract activity,
            live contract state, and archived historical milestones.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void runCheck(Boolean(result))}
          disabled={loading}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-sky-500/70 bg-sky-500/20 px-4 py-2 text-xs font-semibold text-sky-100 transition-colors hover:bg-sky-500/30 disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Probing Testnet…
            </>
          ) : result ? (
            <>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh Live Verification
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
        <div className="mt-5 space-y-5">
          {/* SECTION A — LIVE NETWORK HEALTH */}
          <div>
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Section A — Live Network Health
            </h3>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="min-w-0 rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-100">Stellar Testnet RPC</span>
                  <StateBadge state={result.stellarRpc.state} />
                </div>
                {result.stellarRpc.reachable ? (
                  <>
                    <dl className="mt-2.5 space-y-1 text-slate-400">
                      <div className="flex flex-wrap justify-between gap-2">
                        <dt>RPC Health Status</dt>
                        <dd className="font-mono text-slate-200">{result.stellarRpc.status}</dd>
                      </div>
                      <div className="flex flex-wrap justify-between gap-2">
                        <dt>Protocol / Network</dt>
                        <dd className="font-mono text-slate-200">
                          {result.stellarRpc.protocolVersion !== null
                            ? `Protocol ${result.stellarRpc.protocolVersion}`
                            : 'Protocol unavailable'}{' '}
                          · {result.stellarRpc.networkMatchesTestnet ? 'Testnet' : 'Mismatch'}
                        </dd>
                      </div>
                      <div className="flex flex-wrap justify-between gap-2">
                        <dt>Latest Ledger</dt>
                        <dd className="font-mono text-emerald-300">
                          {result.stellarRpc.latestLedger?.toLocaleString() ?? '—'}
                        </dd>
                      </div>
                      <div className="flex flex-wrap justify-between gap-2">
                        <dt>RPC Latency</dt>
                        <dd className="font-mono text-slate-200">
                          {result.stellarRpc.latencyMs !== null
                            ? `${result.stellarRpc.latencyMs}ms`
                            : '—'}
                        </dd>
                      </div>
                      <div className="flex flex-wrap justify-between gap-2">
                        <dt>Rolling Retention Window</dt>
                        <dd className="font-mono text-slate-300">
                          {result.stellarRpc.oldestLedger !== null &&
                          result.stellarRpc.latestLedger !== null
                            ? `${result.stellarRpc.oldestLedger.toLocaleString()} – ${result.stellarRpc.latestLedger.toLocaleString()}`
                            : '—'}
                        </dd>
                      </div>
                    </dl>
                    {result.stellarRpc.error ? (
                      <p
                        role="status"
                        className="mt-2.5 rounded border border-amber-800/70 bg-amber-950/35 px-2.5 py-1.5 text-[11px] text-amber-200"
                      >
                        {result.stellarRpc.error}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p className="mt-2 text-amber-200">
                    {result.stellarRpc.error ?? 'RPC unavailable'}
                  </p>
                )}
              </div>

              <div className="min-w-0 rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-100">Read-Only API + Neon DB</span>
                  {result.apiStack.reachable ? (
                    <Badge tone="success">
                      {`${result.apiStack.database ?? 'connected'} · ${result.apiStack.latencyMs}ms`}
                    </Badge>
                  ) : (
                    <Badge tone="danger">API UNAVAILABLE</Badge>
                  )}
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
                      <dt>Historical Indexed Events</dt>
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
                  <p className="mt-2 text-rose-300">
                    {result.apiStack.error ?? 'Unable to reach read-only ORBIT TRUST API'}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* SECTION B — LIVE CONTRACT STATE & RECENT VERIFIED ACTIVITY */}
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Section B — Live Contract State &amp; Recent Activity
              </h3>
              <StateBadge state={result.contractState.state} />
            </div>

            <div className="mb-3 rounded-lg border border-sky-900/60 bg-sky-950/20 p-3 text-xs">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-slate-200">{result.contractState.summary}</span>
                {result.contractState.error ? (
                  <span className="text-[11px] text-amber-300">{result.contractState.error}</span>
                ) : null}
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                {contractList.length > 0 ? (
                  contractList.map((c) => (
                    <div
                      key={c.key}
                      className="flex flex-col gap-1 rounded border border-slate-800/80 bg-slate-950/50 px-2.5 py-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400">{c.contract}</span>
                        <span
                          className={`font-mono font-semibold ${
                            c.count !== null ? 'text-sky-200' : 'text-amber-300'
                          }`}
                        >
                          {c.count !== null ? c.count.toLocaleString() : 'Unavailable'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <StateBadge state={c.state} />
                      </div>
                    </div>
                  ))
                ) : (
                  <>
                    <div>
                      <span className="text-slate-400">AgentRegistry Count: </span>
                      <span className="font-mono font-semibold text-sky-200">
                        {result.contractState.agentCount !== null
                          ? result.contractState.agentCount.toLocaleString()
                          : 'Unavailable'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">TrustEscrow Count: </span>
                      <span className="font-mono font-semibold text-emerald-200">
                        {result.contractState.agreementCount !== null
                          ? result.contractState.agreementCount.toLocaleString()
                          : 'Unavailable'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">ProofVerifier Count: </span>
                      <span className="font-mono font-semibold text-indigo-200">
                        {result.contractState.verificationCount !== null
                          ? result.contractState.verificationCount.toLocaleString()
                          : 'Unavailable'}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {meta && meta.searchStartLedger !== null && meta.searchEndLedger !== null ? (
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <span>
                  Search coverage:{' '}
                  <span className="font-mono text-slate-200">
                    {meta.searchStartLedger.toLocaleString()} –{' '}
                    {meta.searchEndLedger.toLocaleString()}
                  </span>{' '}
                  ({meta.ledgersScanned.toLocaleString()} ledgers · {meta.pagesFetched}/
                  {meta.maxPagesLimit} pages)
                </span>
                <Badge tone={meta.coveredFullRetentionWindow ? 'success' : 'info'}>
                  {meta.coveredFullRetentionWindow
                    ? 'Full RPC Retention Window'
                    : 'Bounded Recent Scan'}
                </Badge>
              </div>
            ) : null}

            {!rpcHealthy && result.stellarRpc.reachable && result.recentActivity.length > 0 ? (
              <div
                role="status"
                className="mb-2.5 rounded-lg border border-amber-800/70 bg-amber-950/30 px-3.5 py-2 text-[11px] text-amber-200"
              >
                RPC health status was &ldquo;{result.stellarRpc.status}&rdquo; during this check.
                Transaction records below were independently looked up, but network health is
                degraded.
              </div>
            ) : null}

            {meta && (meta.paginationTruncated || !meta.completed) && result.recentActivity.length > 0 ? (
              <div
                role="status"
                className="mb-2.5 rounded-lg border border-amber-800/70 bg-amber-950/25 px-3.5 py-2 text-xs text-amber-200"
              >
                Some recent activity may be unavailable because the verification query reached its
                current limit.
              </div>
            ) : null}

            {result.recentActivityError && result.recentActivity.length === 0 ? (
              <div className="rounded-lg border border-amber-800/70 bg-amber-950/25 px-3.5 py-2.5 text-xs text-amber-200">
                {meta?.emptyStateMessage ??
                  'Some recent activity may be unavailable because the verification query reached its current limit.'}{' '}
                <span className="mt-1 block font-mono text-[11px] text-amber-300/90">
                  Detail: {result.recentActivityError}
                </span>
              </div>
            ) : result.recentActivity.length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-slate-950/50 px-3.5 py-3 text-xs text-slate-300">
                {meta?.emptyStateMessage ??
                  'No matching ORBIT TRUST activity was found in the recent ledger range checked. Historical evidence remains available below.'}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/50">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="px-3 py-2 font-medium">Operation</th>
                      <th className="px-3 py-2 font-medium">Contract</th>
                      <th className="px-3 py-2 font-medium">Ledger</th>
                      <th className="px-3 py-2 font-medium">UTC Time</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                      <th className="px-3 py-2 font-medium">Transaction</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {result.recentActivity.map((item) => (
                      <tr key={item.txHash}>
                        <td className="px-3 py-2 font-medium text-slate-200">
                          {item.operationType}
                          {item.diagnostic ? (
                            <div className="mt-0.5 text-[11px] font-normal text-amber-300">
                              {item.diagnostic}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-300">{item.contract}</td>
                        <td className="px-3 py-2 font-mono text-slate-300">
                          {item.ledger ?? '—'}
                          {item.verificationState === 'LEDGER_MISMATCH' &&
                          item.verifiedLedger !== null ? (
                            <span className="mt-0.5 block text-[10px] text-rose-300">
                              Event #{item.eventLedger} vs RPC #{item.verifiedLedger}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-400">
                          {item.closedAt ?? '—'}
                        </td>
                        <td className="px-3 py-2">
                          <StateBadge state={item.verificationState} />
                        </td>
                        <td className="px-3 py-2">
                          <div className="inline-flex items-center gap-1">
                            <a
                              href={item.explorerUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-mono text-sky-400 hover:text-sky-300 hover:underline"
                            >
                              {item.txHash.slice(0, 8)}...{item.txHash.slice(-6)}
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                            <CopyHashButton hash={item.txHash} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* SECTION C — HISTORICAL EVIDENCE */}
          <div>
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Section C — Historical Evidence (2026-12-16)
            </h3>
            <p className="mb-2.5 text-[11px] leading-relaxed text-slate-400">
              Stellar Testnet RPC retains a rolling transaction history. Older milestones are
              preserved in ORBIT TRUST&apos;s historical evidence archive and may no longer be
              retrievable through the current RPC.
            </p>
            <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/50">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="px-3 py-2 font-medium">Milestone</th>
                    <th className="px-3 py-2 font-medium">Historical Ledger</th>
                    <th className="px-3 py-2 font-medium">Live RPC Check</th>
                    <th className="px-3 py-2 font-medium">Archive &amp; Explorer</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {result.historicalMilestones.map((tx) => (
                    <tr key={tx.id}>
                      <td className="px-3 py-2 font-medium text-slate-200">
                        {tx.label}
                        <span className="ml-1.5 font-normal text-slate-500">({tx.contract})</span>
                        {tx.diagnostic ? (
                          <div className="mt-0.5 text-[11px] font-normal text-rose-300">
                            {tx.diagnostic}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-400">
                        {tx.historicalLedger}
                        {tx.verificationState === 'LEDGER_MISMATCH' &&
                        tx.verifiedLedger !== null ? (
                          <span className="mt-0.5 block text-[10px] text-rose-300">
                            RPC returned #{tx.verifiedLedger}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2">
                        <StateBadge state={tx.verificationState} />
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={tx.explorerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-sky-400 hover:text-sky-300 hover:underline"
                          >
                            {tx.hash.slice(0, 8)}...{tx.hash.slice(-6)}
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                          <CopyHashButton hash={tx.hash} />
                          <span className="hidden font-mono text-[10px] text-slate-500 xl:inline">
                            {tx.evidencePath}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <p>
              Last independently checked:{' '}
              <span className="font-mono text-slate-300">{result.verifiedAt}</span>. Live contract
              state counters are kept strictly separate from historical 2026-12-16 snapshot totals.
            </p>
            {result.cache ? (
              <Badge tone={result.cache.cached ? 'warning' : 'success'}>
                {result.cache.cached
                  ? result.cache.throttledForceRefresh
                    ? `Cached (${Math.round(result.cache.ageMs / 1000)}s ago · cooldown active)`
                    : `Cached (${Math.round(result.cache.ageMs / 1000)}s ago)`
                  : 'Freshly fetched'}
              </Badge>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
