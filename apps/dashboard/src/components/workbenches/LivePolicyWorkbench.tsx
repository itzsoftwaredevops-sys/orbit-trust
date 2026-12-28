'use client';

import React, { useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { randomHex32, useWallet } from '@/components/wallet/WalletContext';
import { Badge, StellarExplorerLink } from '@/components/ui/Primitives';

export function LivePolicyWorkbench() {
  const {
    publicKey,
    connecting,
    sessionAgents,
    sessionPolicies,
    createBrowserTestnetWallet,
    executeAction,
    addSessionPolicy,
  } = useWallet();

  const [agentIdHex, setAgentIdHex] = useState(sessionAgents[0]?.agentIdHex ?? '');
  const [maxPerTxXlm, setMaxPerTxXlm] = useState('2.0');
  const [maxCumulativeXlm, setMaxCumulativeXlm] = useState('5.0');
  const [durationHours, setDurationHours] = useState('24');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastTx, setLastTx] = useState<{ hash: string; ledger: number | null; policyIdHex: string } | null>(null);

  async function handleCreatePolicy(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLastTx(null);
    setSubmitting(true);
    try {
      const activePub = publicKey ?? (await createBrowserTestnetWallet());
      const resolvedAgentId = agentIdHex.trim() || sessionAgents[0]?.agentIdHex || randomHex32();
      const policyIdHex = randomHex32();
      const perTxStroops = BigInt(Math.round(Number(maxPerTxXlm) * 1e7)).toString();
      const cumStroops = BigInt(Math.round(Number(maxCumulativeXlm) * 1e7)).toString();
      const nowSec = Math.floor(Date.now() / 1000) - 30;
      const expSec = nowSec + Math.max(1, Number(durationHours)) * 3600;
      const expiresAtIso = new Date(expSec * 1000).toISOString();

      const receipt = await executeAction({
        action: 'create_policy',
        label: `Create Policy (${maxPerTxXlm} / ${maxCumulativeXlm} XLM)`,
        args: {
          policyIdHex,
          agentIdHex: resolvedAgentId,
          owner: activePub,
          maxPerTxStroops: perTxStroops,
          maxCumulativeStroops: cumStroops,
          allowedCounterparties: [],
          validFrom: nowSec.toString(),
          expiresAt: expSec.toString(),
        },
      });

      addSessionPolicy({
        policyIdHex,
        agentIdHex: resolvedAgentId,
        ownerPublicKey: activePub,
        maxPerTxXlm,
        maxCumulativeXlm,
        expiresAtIso,
        txHash: receipt.hash,
        ledger: receipt.ledger,
        explorerUrl: receipt.explorerUrl,
      });
      setLastTx({ hash: receipt.hash, ledger: receipt.ledger, policyIdHex });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Policy creation failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mb-6 min-w-0 max-w-full rounded-xl border border-indigo-800/70 bg-gradient-to-br from-[#0e1429] to-[#0a1220] p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-indigo-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-100">
              Deploy a Live Spending Policy On-Chain
            </h2>
            <Badge tone="success">Real Soroban Tx · PolicyManager</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Locks programmable per-transaction and cumulative XLM spending limits directly into{' '}
            <code className="font-mono text-indigo-300">PolicyManager</code> on Stellar Testnet.
          </p>
        </div>
      </div>

      <form onSubmit={handleCreatePolicy} className="grid gap-3 md:grid-cols-4">
        <label className="block text-xs md:col-span-2">
          <span className="text-slate-400">Agent ID (optional — auto-generates if blank)</span>
          <input
            type="text"
            placeholder={sessionAgents[0]?.agentIdHex ?? 'Leave blank or paste 64-hex agent ID'}
            value={agentIdHex}
            onChange={(e) => setAgentIdHex(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-sky-300"
          />
        </label>

        <label data-tour="policy-caps" className="block text-xs">
          <span className="text-slate-400">Max / Tx (XLM)</span>
          <input
            type="number"
            step="0.1"
            min="0.1"
            max="1000"
            required
            value={maxPerTxXlm}
            onChange={(e) => setMaxPerTxXlm(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-slate-100"
          />
        </label>

        <label className="block text-xs">
          <span className="text-slate-400">Max Cumulative (XLM)</span>
          <input
            type="number"
            step="0.1"
            min="0.1"
            max="10000"
            required
            value={maxCumulativeXlm}
            onChange={(e) => setMaxCumulativeXlm(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-slate-100"
          />
        </label>

        <label className="block text-xs">
          <span className="text-slate-400">Duration (hours)</span>
          <input
            type="number"
            min="1"
            max="720"
            required
            value={durationHours}
            onChange={(e) => setDurationHours(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-slate-100"
          />
        </label>

        <div className="flex flex-wrap items-end gap-3 md:col-span-3">
          <button
            type="submit"
            data-tour="policy-deploy-btn"
            disabled={submitting || connecting}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-400 disabled:opacity-60"
          >
            {submitting || connecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
            {submitting
              ? 'Signing & Confirming…'
              : publicKey
                ? 'Deploy Policy On-Chain'
                : 'Fund Wallet & Deploy Policy'}
          </button>
          <span className="text-[11px] text-slate-400">Asset: Testnet XLM SAC (CDLZFC…YSC)</span>
        </div>
      </form>

      {error ? (
        <div role="alert" className="mt-3 rounded-lg border border-rose-800/80 bg-rose-950/40 px-3.5 py-2 text-xs text-rose-200">
          {error}
        </div>
      ) : null}

      {lastTx ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-800/70 bg-emerald-950/35 px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Policy deployed on-chain! ID{' '}
              <code className="font-mono text-emerald-100">{lastTx.policyIdHex.slice(0, 12)}…</code> ·
              Ledger {lastTx.ledger ?? 'pending'}
            </span>
          </div>
          <StellarExplorerLink type="tx" value={lastTx.hash} />
        </div>
      ) : null}

      {sessionPolicies.length > 0 ? (
        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/50">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="px-3 py-2 font-medium">Policy ID</th>
                <th className="px-3 py-2 font-medium">Max / Tx</th>
                <th className="px-3 py-2 font-medium">Max Cumulative</th>
                <th className="px-3 py-2 font-medium">Ledger</th>
                <th className="px-3 py-2 font-medium">Stellar Expert</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {sessionPolicies.map((p) => (
                <tr key={p.policyIdHex}>
                  <td className="px-3 py-2 font-mono text-sky-300">{p.policyIdHex.slice(0, 14)}…</td>
                  <td className="px-3 py-2 font-mono text-emerald-300">{p.maxPerTxXlm} XLM</td>
                  <td className="px-3 py-2 font-mono text-slate-200">{p.maxCumulativeXlm} XLM</td>
                  <td className="px-3 py-2 font-mono text-slate-400">{p.ledger ?? '—'}</td>
                  <td className="px-3 py-2"><StellarExplorerLink type="tx" value={p.txHash} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
