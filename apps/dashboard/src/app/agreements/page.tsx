import React from 'react';
import { formatXlm, getServerOrbitClient, safeQuery } from '@/lib/orbit';
import { ApiRecoveryNotice } from '@/components/ui/ApiRecoveryNotice';
import { LiveEscrowWorkbench } from '@/components/workbenches/LiveEscrowWorkbench';
import { Badge, Card, EmptyState, PageHeader, StellarExplorerLink } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

type Phase4Agreement = {
  agreementIdHex?: string;
  taskId?: string;
  amountStroops?: string;
  createTxHash?: string;
  fundTxHash?: string;
  startTxHash?: string;
  submitEvidenceTxHash?: string;
  approveTxHash?: string;
  releaseTxHash?: string;
  settlementLedger?: number;
};

export default async function AgreementsPage() {
  const orbit = getServerOrbitClient();
  const [agreementsRes, contractsRes, phase4Res] = await Promise.all([
    safeQuery(() => orbit.agreements.list({ limit: 50 }), []),
    safeQuery(() => orbit.network.getContracts(), null),
    safeQuery(() => orbit.agentRuntime.getDemoEvidence(), null),
  ]);

  const phase4 = phase4Res.data as {
    agreement?: Phase4Agreement;
    evidence?: { commitmentHash?: string; algorithm?: string };
    steps?: Array<{ step?: string; ledger?: number; txHash?: string; stage?: string }>;
  } | null;

  const findStepLedger = (txHash?: string) =>
    phase4?.steps?.find((s) => s.txHash && s.txHash === txHash)?.ledger ?? '—';

  const lifecycle = phase4?.agreement
    ? [
        { label: 'CREATED', txHash: phase4.agreement.createTxHash, ledger: findStepLedger(phase4.agreement.createTxHash) },
        { label: 'FUNDED (1.0 XLM)', txHash: phase4.agreement.fundTxHash, ledger: findStepLedger(phase4.agreement.fundTxHash) },
        { label: 'IN_PROGRESS', txHash: phase4.agreement.startTxHash, ledger: findStepLedger(phase4.agreement.startTxHash) },
        { label: 'EVIDENCE_SUBMITTED', txHash: phase4.agreement.submitEvidenceTxHash, ledger: findStepLedger(phase4.agreement.submitEvidenceTxHash) },
        { label: 'APPROVED', txHash: phase4.agreement.approveTxHash, ledger: findStepLedger(phase4.agreement.approveTxHash) },
        { label: 'SETTLED (RELEASED)', txHash: phase4.agreement.releaseTxHash, ledger: phase4.agreement.settlementLedger ?? '—' },
      ]
    : [];

  const failedSections: string[] = [];
  if (phase4Res.error) failedSections.push('verified on-chain escrow evidence');
  if (agreementsRes.error) failedSections.push('historical API agreement records');

  return (
    <div>
      <PageHeader
        title="Agreements & Conditional Escrow"
        subtitle="Lock funds for a job, review delivery and follow the payment through to release."
        badge="TrustEscrow Custody"
        action={{ label: 'View settlement history', href: '#verified-escrow' }}
      />

      {failedSections.length > 0 ? <ApiRecoveryNotice sections={failedSections} /> : null}

      <LiveEscrowWorkbench />

      {contractsRes.data ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-surface px-4 py-3 text-xs text-slate-300">
          <span>
            Escrow funds are held exclusively by the{' '}
            <strong className="text-slate-100">TrustEscrow</strong> Soroban contract. Providers
            cannot self-approve delivery.
          </span>
          <StellarExplorerLink type="contract" value={contractsRes.data.contracts.trustEscrow} />
        </div>
      ) : null}

      <div id="verified-escrow" tabIndex={-1} className="scroll-mt-24 outline-none">
      <Card
        title="Escrow history · 16 December 2026"
        description="ResearchBot → DataAgent 1.0 XLM conditional settlement verified end-to-end on TrustEscrow (6 contractual escrow states, distinct from the 7-stage homepage walkthrough)."
      >
        {phase4?.agreement?.agreementIdHex ? (
          <div className="space-y-4">
            <div className="grid gap-3 rounded-lg border border-emerald-900/60 bg-slate-950/60 p-3.5 text-xs sm:grid-cols-3">
              <div>
                <div className="text-slate-400">Agreement ID</div>
                <div className="mt-0.5 font-mono text-sky-300">
                  {phase4.agreement.agreementIdHex.slice(0, 16)}...
                </div>
              </div>
              <div>
                <div className="text-slate-400">Settled Amount</div>
                <div className="mt-0.5 font-mono text-emerald-300">
                  {formatXlm(phase4.agreement.amountStroops)} ({phase4.agreement.amountStroops} stroops)
                </div>
              </div>
              <div>
                <div className="text-slate-400">Evidence Commitment ({phase4.evidence?.algorithm ?? 'Ed25519'})</div>
                <div className="mt-0.5 font-mono text-slate-200">
                  {phase4.evidence?.commitmentHash
                    ? `${phase4.evidence.commitmentHash.slice(0, 16)}...`
                    : '—'}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="whitespace-nowrap py-2 pr-3 font-medium">Lifecycle Stage</th>
                    <th className="whitespace-nowrap py-2 pr-3 font-medium">Status</th>
                    <th className="whitespace-nowrap py-2 pr-3 font-medium">Ledger</th>
                    <th className="whitespace-nowrap py-2 font-medium">Stellar Expert (Testnet)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {lifecycle.map((step) => (
                    <tr key={step.label}>
                      <td className="whitespace-nowrap py-2 pr-3 font-mono font-medium text-slate-200">{step.label}</td>
                      <td className="whitespace-nowrap py-2 pr-3">
                        <Badge tone="success">Confirmed (Historical)</Badge>
                      </td>
                      <td className="whitespace-nowrap py-2 pr-3 font-mono tabular-nums text-slate-400">{step.ledger}</td>
                      <td className="whitespace-nowrap py-2">
                        {step.txHash ? <StellarExplorerLink type="tx" value={step.txHash} /> : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <EmptyState
            title="Verified escrow lifecycle evidence unavailable"
            description="Retry once the read-only ORBIT TRUST API responds."
          />
        )}
      </Card>
      </div>

      <details className="snapshot">
        <summary>Development snapshot · unfunded agreements</summary>
        <Card
          title={`Historical API Development Agreement Records (${agreementsRes.error ? '—' : agreementsRes.data.length})`}
          description="Saved snapshot of pre-funding CREATED agreement records created during API development. These records have NOT been funded or settled on-chain."
          className="mt-6"
        >
          {agreementsRes.error ? (
            <EmptyState
              title="Snapshot agreement records unavailable"
              description="Retry once the read-only ORBIT TRUST API responds."
            />
          ) : agreementsRes.data.length === 0 ? (
            <EmptyState
              title="No snapshot agreement records"
              description="No development agreement records exist in this snapshot."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3 font-medium">Agreement ID</th>
                    <th className="py-2 pr-3 font-medium">State</th>
                    <th className="py-2 pr-3 font-medium">Amount (stroops)</th>
                    <th className="py-2 pr-3 font-medium">Buyer Owner</th>
                    <th className="py-2 font-medium">Provider Owner</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {agreementsRes.data.map((ag, i) => (
                    <tr key={String(ag.id ?? i)}>
                      <td className="py-2.5 pr-3 font-mono text-sky-300">
                        {String(ag.agreement_id_hex ?? '').slice(0, 14)}...
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={ag.state === 'SETTLED' ? 'success' : 'warning'}>
                          {String(ag.state ?? 'CREATED')}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-200">
                        {String(ag.payment_amount ?? '—')}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-400">
                        {String(ag.buyer_owner ?? '').slice(0, 12)}...
                      </td>
                      <td className="py-2.5 font-mono text-slate-400">
                        {String(ag.provider_owner ?? '').slice(0, 12)}...
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </details>
    </div>
  );
}
