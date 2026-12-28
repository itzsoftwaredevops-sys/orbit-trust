'use client';

import React, { useState } from 'react';
import { Bot, CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import {
  decodeStellarPublicKeyToHex,
  hexToBytes,
  randomHex32,
  sha256HexBrowser,
  useWallet,
} from '@/components/wallet/WalletContext';
import { Badge, StellarExplorerLink } from '@/components/ui/Primitives';

export function LiveAgentWorkbench() {
  const {
    publicKey,
    connecting,
    onChainCounts,
    sessionAgents,
    createBrowserTestnetWallet,
    executeAction,
    addSessionAgent,
  } = useWallet();

  const [name, setName] = useState('JudgeAgent');
  const [role, setRole] = useState<'BUYER' | 'PROVIDER'>('BUYER');
  const [metadataUri, setMetadataUri] = useState('https://orbit-trust.xyz/agents/judge-agent.json');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastTx, setLastTx] = useState<{ hash: string; ledger: number | null; agentIdHex: string } | null>(null);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLastTx(null);
    setSubmitting(true);
    try {
      const activePub = publicKey ?? (await createBrowserTestnetWallet());
      const agentIdHex = randomHex32();
      const rawPubHex = decodeStellarPublicKeyToHex(activePub);
      const keyCommitmentHex = await sha256HexBrowser(hexToBytes(rawPubHex));
      const metadataHashHex = await sha256HexBrowser(
        JSON.stringify({ name: name.trim(), role, metadataUri: metadataUri.trim(), owner: activePub })
      );

      const receipt = await executeAction({
        action: 'register_agent',
        label: `Register Agent: ${name.trim()}`,
        args: {
          agentIdHex,
          owner: activePub,
          keyCommitmentHex,
          metadataUri: metadataUri.trim(),
          metadataHashHex,
        },
      });

      addSessionAgent({
        agentIdHex,
        name: name.trim(),
        role,
        ownerPublicKey: activePub,
        keyCommitmentHex,
        metadataUri: metadataUri.trim(),
        txHash: receipt.hash,
        ledger: receipt.ledger,
        explorerUrl: receipt.explorerUrl,
      });
      setLastTx({ hash: receipt.hash, ledger: receipt.ledger, agentIdHex });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Agent registration failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mb-6 min-w-0 max-w-full rounded-xl border border-sky-800/70 bg-gradient-to-br from-[#0c162b] to-[#0a1220] p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Bot className="h-4 w-4 text-sky-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-100">
              Register a Live Agent On-Chain
            </h2>
            <Badge tone="success">Real Soroban Tx · AgentRegistry</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Creates a unique 32-byte agent identity with SHA-256 key commitment directly in{' '}
            <code className="font-mono text-sky-300">AgentRegistry</code> on Stellar Testnet.
          </p>
        </div>
        <Badge tone="info">
          Live On-Chain Count: {onChainCounts.agentCount ?? '—'}
        </Badge>
      </div>

      <form onSubmit={handleRegister} className="grid gap-3 md:grid-cols-3">
        <label data-tour="agent-form" className="block text-xs">
          <span className="text-slate-400">Agent Name</span>
          <input
            type="text"
            required
            maxLength={64}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              const slug = e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'agent';
              setMetadataUri(`https://orbit-trust.xyz/agents/${slug}.json`);
            }}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-slate-100"
          />
        </label>

        <label className="block text-xs">
          <span className="text-slate-400">Role</span>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as 'BUYER' | 'PROVIDER')}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-slate-100"
          >
            <option value="BUYER">BUYER</option>
            <option value="PROVIDER">PROVIDER</option>
          </select>
        </label>

        <label className="block text-xs">
          <span className="text-slate-400">Metadata URI</span>
          <input
            type="url"
            required
            maxLength={256}
            value={metadataUri}
            onChange={(e) => setMetadataUri(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-sky-300"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3 md:col-span-3">
          <button
            type="submit"
            data-tour="agent-register-btn"
            disabled={submitting || connecting}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60"
          >
            {submitting || connecting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {submitting
              ? 'Signing & Confirming on Stellar Testnet…'
              : publicKey
                ? 'Register Agent On-Chain'
                : 'Fund Testnet Wallet & Register Agent'}
          </button>
          <span className="text-[11px] text-slate-400">
            Zero real money required. Uses free Stellar Testnet XLM via Friendbot or Freighter.
          </span>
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
              Agent registered on-chain! ID{' '}
              <code className="font-mono text-emerald-100">{lastTx.agentIdHex.slice(0, 12)}…</code> ·
              Ledger {lastTx.ledger ?? 'pending'}
            </span>
          </div>
          <StellarExplorerLink type="tx" value={lastTx.hash} />
        </div>
      ) : null}

      {sessionAgents.length > 0 ? (
        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/50">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="px-3 py-2 font-medium">Your Live Agents (This Session)</th>
                <th className="px-3 py-2 font-medium">Role</th>
                <th className="px-3 py-2 font-medium">Agent ID</th>
                <th className="px-3 py-2 font-medium">Ledger</th>
                <th className="px-3 py-2 font-medium">Stellar Expert</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {sessionAgents.map((a) => (
                <tr key={a.agentIdHex}>
                  <td className="px-3 py-2 font-semibold text-slate-100">{a.name}</td>
                  <td className="px-3 py-2"><Badge tone="indigo">{a.role}</Badge></td>
                  <td className="px-3 py-2 font-mono text-sky-300">{a.agentIdHex.slice(0, 14)}…</td>
                  <td className="px-3 py-2 font-mono text-slate-400">{a.ledger ?? '—'}</td>
                  <td className="px-3 py-2"><StellarExplorerLink type="tx" value={a.txHash} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
