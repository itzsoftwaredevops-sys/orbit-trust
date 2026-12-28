'use client';

import React, { useState } from 'react';
import { CheckCircle2, Loader2, Scale } from 'lucide-react';
import {
  randomHex32,
  sha256HexBrowser,
  useWallet,
  type SessionAgreement,
} from '@/components/wallet/WalletContext';
import { Badge, StellarExplorerLink } from '@/components/ui/Primitives';

const DEFAULT_ARBITRATOR = 'GCVRNCZUROTZPOJELJW4T2TFY3L5C656SEAJLTAI56W47SHINHJ45452';

export function LiveEscrowWorkbench() {
  const {
    publicKey,
    providerPublicKey,
    providerXlmBalance,
    connecting,
    onChainCounts,
    sessionAgents,
    sessionAgreements,
    createBrowserTestnetWallet,
    ensureProviderWallet,
    executeAction,
    upsertSessionAgreement,
  } = useWallet();

  const [taskTitle, setTaskTitle] = useState('Autonomous Market Research Package');
  const [amountXlm, setAmountXlm] = useState('1.0');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCreateAgreement(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusyKey('create');
    try {
      const buyerOwner = publicKey ?? (await createBrowserTestnetWallet());
      const provOwner = providerPublicKey ?? (await ensureProviderWallet());
      const agreementIdHex = randomHex32();
      const buyerAgentHex = sessionAgents.find((a) => a.role === 'BUYER')?.agentIdHex ?? randomHex32();
      const providerAgentHex = randomHex32();
      const amountStroops = BigInt(Math.round(Number(amountXlm) * 1e7)).toString();
      const taskDescriptionHash = await sha256HexBrowser(taskTitle.trim());
      const acceptanceCriteriaHash = await sha256HexBrowser(`SIGNED_ED25519_EVIDENCE:${taskTitle.trim()}`);
      const deadline = String(Math.floor(Date.now() / 1000) + 86400);

      const receipt = await executeAction({
        action: 'create_agreement',
        role: 'buyer',
        label: `Create Escrow (${amountXlm} XLM)`,
        args: {
          agreementIdHex,
          buyerAgentHex,
          providerAgentHex,
          buyerOwner,
          providerOwner: provOwner,
          arbitrator: DEFAULT_ARBITRATOR,
          paymentAmountStroops: amountStroops,
          taskDescriptionHash,
          acceptanceCriteriaHash,
          deadline,
        },
      });

      upsertSessionAgreement({
        agreementIdHex,
        buyerAgentHex,
        providerAgentHex,
        buyerOwner,
        providerOwner: provOwner,
        arbitrator: DEFAULT_ARBITRATOR,
        amountXlm,
        amountStroops,
        taskTitle: taskTitle.trim(),
        state: 'CREATED',
        txHistory: [{ stage: 'CREATED', hash: receipt.hash, ledger: receipt.ledger, explorerUrl: receipt.explorerUrl }],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create escrow agreement');
    } finally {
      setBusyKey(null);
    }
  }

  async function advance(
    ag: SessionAgreement,
    stage: SessionAgreement['state'],
    action: string,
    role: 'buyer' | 'provider'
  ) {
    setError(null);
    setBusyKey(`${ag.agreementIdHex}-${action}`);
    try {
      let extraArgs: Record<string, unknown> = {};
      let evidenceHashHex = ag.evidenceHashHex;
      if (action === 'submit_evidence') {
        evidenceHashHex = await sha256HexBrowser(
          JSON.stringify({ agreementId: ag.agreementIdHex, task: ag.taskTitle, deliveredAt: new Date().toISOString() })
        );
        extraArgs = { evidenceCommitmentHex: evidenceHashHex };
      }

      const receipt = await executeAction({
        action,
        role,
        label: `Escrow ${stage} (${ag.amountXlm} XLM)`,
        args: { agreementIdHex: ag.agreementIdHex, ...extraArgs },
      });

      upsertSessionAgreement({
        ...ag,
        state: stage,
        evidenceHashHex,
        txHistory: [
          ...ag.txHistory,
          { stage, hash: receipt.hash, ledger: receipt.ledger, explorerUrl: receipt.explorerUrl },
        ],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed ${action}`);
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <section className="mb-6 min-w-0 max-w-full rounded-xl border border-emerald-800/70 bg-gradient-to-br from-[#0a1c22] to-[#0a1220] p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Scale className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-100">
              Live 6-Stage Conditional Escrow Studio
            </h2>
            <Badge tone="success">Real Soroban Tx · TrustEscrow</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Execute the full Buyer ↔ Provider escrow lifecycle on Stellar Testnet:{' '}
            <span className="font-mono text-slate-200">
              CREATED → FUNDED → IN_PROGRESS → EVIDENCE_SUBMITTED → APPROVED → SETTLED
            </span>
            . One action creates a separate temporary Provider Testnet Demo Wallet (no real-world
            monetary value) so you can sign both sides.
          </p>
        </div>
        <Badge tone="info">
          Live On-Chain Agreements: {onChainCounts.agreementCount ?? '—'}
        </Badge>
      </div>

      <form onSubmit={handleCreateAgreement} className="grid gap-3 md:grid-cols-4">
        <label data-tour="escrow-task" className="block text-xs md:col-span-2">
          <span className="text-slate-400">Service Task Description</span>
          <input
            type="text"
            required
            maxLength={120}
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-slate-100"
          />
        </label>

        <label data-tour="escrow-amount" className="block text-xs">
          <span className="text-slate-400">Escrow Amount (XLM)</span>
          <input
            type="number"
            step="0.1"
            min="0.1"
            max="100"
            required
            value={amountXlm}
            onChange={(e) => setAmountXlm(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-emerald-300"
          />
        </label>

        <div className="flex items-end">
          <button
            type="submit"
            data-tour="escrow-create-btn"
            disabled={busyKey !== null || connecting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
          >
            {busyKey === 'create' || connecting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : null}
            {busyKey === 'create' ? 'Creating…' : 'Create Live Escrow'}
          </button>
        </div>
      </form>

      {providerPublicKey ? (
        <div className="mt-3 text-[11px] text-slate-400">
          Provider Testnet Demo Wallet:{' '}
          <code className="font-mono text-slate-200">{providerPublicKey.slice(0, 8)}…{providerPublicKey.slice(-6)}</code>
          {providerXlmBalance !== null
            ? ` (${Number(providerXlmBalance).toLocaleString(undefined, { maximumFractionDigits: 2 })} Testnet XLM)`
            : ' (Balance unavailable)'}
        </div>
      ) : null}

      {error ? (
        <div role="alert" className="mt-3 rounded-lg border border-rose-800/80 bg-rose-950/40 px-3.5 py-2 text-xs text-rose-200">
          {error}
        </div>
      ) : null}

      {sessionAgreements.length > 0 ? (
        <div className="mt-5 space-y-4">
          {sessionAgreements.map((ag) => (
            <div
              key={ag.agreementIdHex}
              className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-100">{ag.taskTitle}</span>
                    <Badge tone={ag.state === 'SETTLED' ? 'success' : ag.state === 'CANCELLED' ? 'danger' : 'info'}>
                      {ag.state}
                    </Badge>
                    <Badge tone="indigo">{ag.amountXlm} XLM</Badge>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    ID: {ag.agreementIdHex.slice(0, 20)}…
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {ag.state === 'CREATED' ? (
                    <>
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => void advance(ag, 'FUNDED', 'fund_escrow', 'buyer')}
                        className="rounded-lg bg-sky-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                      >
                        {busyKey === `${ag.agreementIdHex}-fund_escrow` ? 'Funding…' : `2. Fund ${ag.amountXlm} XLM (Buyer)`}
                      </button>
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => void advance(ag, 'CANCELLED', 'cancel_agreement', 'buyer')}
                        className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-300 hover:border-rose-600 hover:text-rose-200 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </>
                  ) : null}
                  {ag.state === 'FUNDED' ? (
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => void advance(ag, 'IN_PROGRESS', 'start_execution', 'provider')}
                      className="rounded-lg bg-indigo-500 px-3 py-1.5 font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
                    >
                      {busyKey === `${ag.agreementIdHex}-start_execution` ? 'Starting…' : '3. Start Execution (Provider)'}
                    </button>
                  ) : null}
                  {ag.state === 'IN_PROGRESS' ? (
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => void advance(ag, 'EVIDENCE_SUBMITTED', 'submit_evidence', 'provider')}
                      className="rounded-lg bg-indigo-500 px-3 py-1.5 font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
                    >
                      {busyKey === `${ag.agreementIdHex}-submit_evidence` ? 'Submitting…' : '4. Submit Evidence (Provider)'}
                    </button>
                  ) : null}
                  {ag.state === 'EVIDENCE_SUBMITTED' ? (
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => void advance(ag, 'APPROVED', 'approve_delivery', 'buyer')}
                      className="rounded-lg bg-sky-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                    >
                      {busyKey === `${ag.agreementIdHex}-approve_delivery` ? 'Approving…' : '5. Approve Delivery (Buyer)'}
                    </button>
                  ) : null}
                  {ag.state === 'APPROVED' ? (
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => void advance(ag, 'SETTLED', 'release_payment', 'buyer')}
                      className="rounded-lg bg-emerald-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                    >
                      {busyKey === `${ag.agreementIdHex}-release_payment` ? 'Releasing…' : `6. Release ${ag.amountXlm} XLM`}
                    </button>
                  ) : null}
                  {ag.state === 'SETTLED' ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Settled On-Chain!
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-800/80 pt-3">
                {ag.txHistory.map((t) => (
                  <div
                    key={t.hash}
                    className="flex items-center gap-2 rounded border border-slate-800 bg-slate-900/70 px-2.5 py-1 text-[11px]"
                  >
                    <span className="font-semibold text-slate-200">{t.stage}</span>
                    <span className="font-mono text-slate-500">L{t.ledger ?? '—'}</span>
                    <StellarExplorerLink type="tx" value={t.hash} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
