import React from 'react';
import { getServerOrbitClient, safeQuery } from '@/lib/orbit';
import { Badge, Card, EmptyState, PageHeader, StellarExplorerLink } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export default async function TransactionsPage() {
  const orbit = getServerOrbitClient();
  const [eventsRes, txRes] = await Promise.all([
    safeQuery(() => orbit.transactions.getEvents({ limit: 40 }), []),
    safeQuery(() => orbit.transactions.list({ limit: 30 }), []),
  ]);

  return (
    <div>
      <PageHeader
        title="Testnet Transaction & Event Explorer"
        subtitle="Authoritative Stellar Testnet contract events and API transaction records with verified Stellar Expert links."
        badge={`${eventsRes.data.length} Events Loaded`}
      />

      <Card
        title="Indexed Soroban Contract Events"
        description="Links are generated strictly for validated 64-hex Stellar Testnet transaction hashes."
      >
        {eventsRes.data.length === 0 ? (
          <EmptyState
            title="No contract events indexed"
            description="Run the event indexer to stream Soroban Testnet events."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Contract</th>
                  <th className="py-2 pr-3 font-medium">Event Type</th>
                  <th className="py-2 pr-3 font-medium">Ledger</th>
                  <th className="py-2 font-medium">Stellar Expert (Testnet)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {eventsRes.data.map((ev, i) => (
                  <tr key={String(ev.id ?? i)}>
                    <td className="py-2 pr-3 font-medium text-slate-200">
                      {String(ev.contract_name)}
                    </td>
                    <td className="py-2 pr-3">
                      <Badge tone="info">{String(ev.event_type)}</Badge>
                    </td>
                    <td className="py-2 pr-3 font-mono text-slate-400">
                      {String(ev.ledger_sequence)}
                    </td>
                    <td className="py-2">
                      <StellarExplorerLink type="tx" value={String(ev.tx_hash ?? '')} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title={`API Transaction Records (${txRes.data.length})`} className="mt-6">
        {txRes.data.length === 0 ? (
          <EmptyState
            title="No API transaction intents recorded"
            description="Transaction intents appear here when agents submit API-coordinated workflows."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Method</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium">Contract</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {txRes.data.slice(0, 15).map((t, i) => (
                  <tr key={String(t.id ?? i)}>
                    <td className="py-2 pr-3 font-mono text-slate-200">{String(t.method)}</td>
                    <td className="py-2 pr-3">
                      <Badge tone={t.status === 'CONFIRMED' ? 'success' : 'neutral'}>
                        {String(t.status)}
                      </Badge>
                    </td>
                    <td className="py-2">
                      <StellarExplorerLink type="contract" value={String(t.contract_id ?? '')} />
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
