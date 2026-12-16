import React from 'react';
import { getServerOrbitClient, safeQuery } from '@/lib/orbit';
import { Badge, Card, EmptyState, PageHeader, StellarExplorerLink } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export default async function AgreementsPage() {
  const orbit = getServerOrbitClient();
  const [agreementsRes, contractsRes] = await Promise.all([
    safeQuery(() => orbit.agreements.list({ limit: 50 }), []),
    safeQuery(() => orbit.network.getContracts(), null),
  ]);

  return (
    <div>
      <PageHeader
        title="Agreements & Conditional Escrow"
        subtitle="Multi-stage TrustEscrow lifecycle: CREATED → FUNDED → IN_PROGRESS → EVIDENCE_SUBMITTED → APPROVED → SETTLED."
        badge="TrustEscrow Custody"
      />

      {contractsRes.data ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0d1424] px-4 py-3 text-xs text-slate-300">
          <span>
            Escrow funds are held exclusively by the{' '}
            <strong className="text-slate-100">TrustEscrow</strong> Soroban contract. Providers
            cannot self-approve delivery.
          </span>
          <StellarExplorerLink type="contract" value={contractsRes.data.contracts.trustEscrow} />
        </div>
      ) : null}

      <Card title={`Service Agreements (${agreementsRes.data.length})`}>
        {agreementsRes.data.length === 0 ? (
          <EmptyState
            title="No agreements in API index"
            description="Create an agreement via POST /api/v1/agreements or run the Phase 4 autonomous escrow demonstration."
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
                      <Badge tone={ag.state === 'SETTLED' ? 'success' : 'info'}>
                        {String(ag.state ?? 'CREATED')}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-200">
                      {String(ag.payment_amount ?? '0')}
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
    </div>
  );
}
