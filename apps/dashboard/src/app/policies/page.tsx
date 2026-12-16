import React from 'react';
import { getServerOrbitClient, safeQuery } from '@/lib/orbit';
import { Badge, Card, EmptyState, PageHeader, StellarExplorerLink } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export default async function PoliciesPage() {
  const orbit = getServerOrbitClient();
  const [agentsRes, contractsRes] = await Promise.all([
    safeQuery(() => orbit.agents.list({ limit: 20 }), []),
    safeQuery(() => orbit.network.getContracts(), null),
  ]);

  const policyLists = await Promise.all(
    agentsRes.data.slice(0, 10).map((a) =>
      safeQuery(() => orbit.policies.listForAgent(String(a.id)), [])
    )
  );
  const allPolicies = policyLists.flatMap((r) => r.data);

  return (
    <div>
      <PageHeader
        title="Spending Policies"
        subtitle="Programmable per-transaction caps, cumulative quotas, asset allowlists, and counterparty restrictions."
        badge="PolicyManager Authoritative"
      />

      {contractsRes.data ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0d1424] px-4 py-3 text-xs text-slate-300">
          <span>
            Final financial spending authorization is enforced on-chain by{' '}
            <strong className="text-slate-100">PolicyManager</strong>. API values are an operational
            index.
          </span>
          <StellarExplorerLink
            type="contract"
            value={contractsRes.data.contracts.policyManager}
          />
        </div>
      ) : null}

      <Card title={`Configured Spending Policies (${allPolicies.length})`}>
        {allPolicies.length === 0 ? (
          <EmptyState
            title="No policies stored in API index"
            description="Create a policy via POST /api/v1/agents/:id/policies or via @orbit-trust/sdk."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Policy ID</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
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
                      <Badge tone={p.status === 'ACTIVE' ? 'success' : 'danger'}>
                        {String(p.status ?? 'UNKNOWN')}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-200">
                      {String(p.max_per_tx ?? '0')}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-200">
                      {String(p.max_cumulative ?? '0')}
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
    </div>
  );
}
