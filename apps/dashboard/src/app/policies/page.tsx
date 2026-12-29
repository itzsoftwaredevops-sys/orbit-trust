import React from 'react';
import { formatXlm, getServerOrbitClient, safeQuery } from '@/lib/orbit';
import { ApiRecoveryNotice } from '@/components/ui/ApiRecoveryNotice';
import { PolicyGuardrailPlayground } from '@/components/interactive/PolicyGuardrailPlayground';
import { LivePolicyWorkbench } from '@/components/workbenches/LivePolicyWorkbench';
import { Badge, Card, EmptyState, PageHeader, StellarExplorerLink } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

type Phase4Policy = {
  policyIdHex?: string;
  maxPerTxStroops?: string;
  maxCumulativeStroops?: string;
  createTxHash?: string;
  authorizeSpendTxHash?: string;
  recordSpendTxHash?: string;
};

export default async function PoliciesPage() {
  const orbit = getServerOrbitClient();
  const [agentsRes, contractsRes, phase4Res] = await Promise.all([
    safeQuery(() => orbit.agents.list({ limit: 20 }), []),
    safeQuery(() => orbit.network.getContracts(), null),
    safeQuery(() => orbit.agentRuntime.getDemoEvidence(), null),
  ]);

  const policyLists = agentsRes.error
    ? []
    : await Promise.all(
        agentsRes.data.slice(0, 10).map((a) =>
          safeQuery(() => orbit.policies.listForAgent(String(a.id)), [])
        )
      );
  const policiesErrored = policyLists.some((r) => Boolean(r.error));
  const allPolicies = policyLists.flatMap((r) => r.data);

  const phase4 = phase4Res.data as {
    policy?: Phase4Policy;
    contracts?: { xlmSac?: string };
    steps?: Array<{ step?: string; ledger?: number; txHash?: string }>;
  } | null;

  const stepLedger = (name: string) => phase4?.steps?.find((s) => s.step === name)?.ledger ?? '—';

  const failedSections: string[] = [];
  if (phase4Res.error) failedSections.push('verified on-chain policy evidence');
  if (agentsRes.error || policiesErrored) failedSections.push('historical API policy records');

  return (
    <div>
      <PageHeader
        title="Spending Policies"
        subtitle="Choose what an agent can spend on each purchase and across its entire budget."
        badge="PolicyManager Authoritative"
        action={{ label: 'View example', href: '#verified-policy' }}
      />

      {failedSections.length > 0 ? <ApiRecoveryNotice sections={failedSections} /> : null}

      <LivePolicyWorkbench />

      {contractsRes.data ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-surface px-4 py-3 text-xs text-slate-300">
          <span>
            Final financial spending authorization is enforced on-chain by{' '}
            <strong className="text-slate-100">PolicyManager</strong>. API values below are a
            historical snapshot index.
          </span>
          <StellarExplorerLink
            type="contract"
            value={contractsRes.data.contracts.policyManager}
          />
        </div>
      ) : null}

      <div id="verified-policy" tabIndex={-1} className="scroll-mt-24 outline-none">
      <Card
        title="Spending policy · 16 December 2026"
        description="PolicyManager applied these limits to ResearchBot’s purchase on Stellar Testnet."
      >
        {phase4?.policy?.policyIdHex ? (
          <div className="grid gap-4 text-xs md:grid-cols-2">
            <dl className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/50 p-3.5">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Policy ID</dt>
                <dd className="font-mono text-sky-300">
                  {phase4.policy.policyIdHex.slice(0, 16)}...
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Max / Transaction</dt>
                <dd className="font-mono text-emerald-300">
                  {formatXlm(phase4.policy.maxPerTxStroops)} ({phase4.policy.maxPerTxStroops} stroops)
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Max Cumulative Quota</dt>
                <dd className="font-mono text-slate-200">
                  {formatXlm(phase4.policy.maxCumulativeStroops)} ({phase4.policy.maxCumulativeStroops} stroops)
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Allowed Asset (XLM SAC)</dt>
                <dd className="font-mono text-slate-300">
                  {phase4.contracts?.xlmSac ? `${phase4.contracts.xlmSac.slice(0, 12)}...` : '—'}
                </dd>
              </div>
            </dl>
            <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">create_policy (Ledger {stepLedger('create_buyer_policy')})</span>
                {phase4.policy.createTxHash ? (
                  <StellarExplorerLink type="tx" value={phase4.policy.createTxHash} />
                ) : null}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">authorize_spend (Ledger {stepLedger('authorize_policy_spend')})</span>
                {phase4.policy.authorizeSpendTxHash ? (
                  <StellarExplorerLink type="tx" value={phase4.policy.authorizeSpendTxHash} />
                ) : null}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">record_spend (Ledger {stepLedger('record_policy_spend')})</span>
                {phase4.policy.recordSpendTxHash ? (
                  <StellarExplorerLink type="tx" value={phase4.policy.recordSpendTxHash} />
                ) : null}
              </div>
              <div className="pt-1">
                <Badge tone="success">Verified Historical On-Chain Enforcement</Badge>
              </div>
            </div>
          </div>
        ) : (
          <EmptyState
            title="Verified policy evidence unavailable"
            description="Retry once the read-only ORBIT TRUST API responds."
          />
        )}
      </Card>
      </div>

      <PolicyGuardrailPlayground />

      <details className="snapshot">
        <summary>Development snapshot · spending policies</summary>
        <Card
          title={`Historical API Development Policy Records (${agentsRes.error || policiesErrored ? '—' : allPolicies.length})`}
          description="Operational policy records from the saved development snapshot (showing first 10 API agent records). Not confirmed on-chain unless matched above."
          className="mt-6"
        >
          {agentsRes.error || policiesErrored ? (
            <EmptyState
              title="Snapshot policy records unavailable"
              description="Retry once the read-only ORBIT TRUST API responds."
            />
          ) : allPolicies.length === 0 ? (
            <EmptyState
              title="No policies stored in snapshot index"
              description="No development policy records matched the first 10 agents."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3 font-medium">Policy ID</th>
                    <th className="py-2 pr-3 font-medium">API Status</th>
                    <th className="py-2 pr-3 font-medium">Max / Tx (stroops)</th>
                    <th className="py-2 pr-3 font-medium">Max Cumulative</th>
                    <th className="py-2 pr-3 font-medium">Allowed Asset</th>
                    <th className="py-2 font-medium">Expires At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {allPolicies.map((p, i) => (
                    <tr key={String(p.id ?? i)}>
                      <td className="py-2.5 pr-3 font-mono text-sky-300">
                        {String(p.policy_id_hex ?? '').slice(0, 14)}...
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={p.status === 'ACTIVE' ? 'neutral' : 'danger'}>
                          {String(p.status ?? 'UNKNOWN')}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-200">
                        {String(p.max_per_tx ?? '—')}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-200">
                        {String(p.max_cumulative ?? '—')}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-400">
                        {String(p.allowed_asset ?? '').slice(0, 12)}...
                      </td>
                      <td className="py-2.5 font-mono text-slate-400">
                        {String(p.expires_at ?? '—')}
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
