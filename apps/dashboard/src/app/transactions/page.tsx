import React from 'react';
import { getServerOrbitClient, safeQuery } from '@/lib/orbit';
import { ApiRecoveryNotice } from '@/components/ui/ApiRecoveryNotice';
import { LiveSessionTxFeed } from '@/components/workbenches/LiveSessionTxFeed';
import { Badge, Card, EmptyState, PageHeader, StellarExplorerLink } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export default async function TransactionsPage() {
  const orbit = getServerOrbitClient();
  const [eventsRes, txRes] = await Promise.all([
    safeQuery(() => orbit.transactions.getEvents({ limit: 50 }), []),
    safeQuery(() => orbit.transactions.list({ limit: 50 }), []),
  ]);

  const failedSections: string[] = [];
  if (eventsRes.error) failedSections.push('indexed contract events');
  if (txRes.error) failedSections.push('pending transaction intents');

  return (
    <div>
      <PageHeader
        title="Testnet Transaction & Event Explorer"
        subtitle="Trace a contract event to its ledger. Unsigned requests appear in a separate list below."
        badge={eventsRes.error ? 'Events Unavailable' : `${eventsRes.data.length} Historical Events`}
      />

      {failedSections.length > 0 ? <ApiRecoveryNotice sections={failedSections} /> : null}

      <LiveSessionTxFeed />

      <div id="verified-events" tabIndex={-1} className="scroll-mt-24 outline-none">
      <Card
        title="Verified Historical Soroban Contract Events (2026-12-16)"
        description="On-chain events indexed from Stellar Testnet. Historical Stellar Expert links may be affected by future SDF Testnet resets."
      >
        {eventsRes.error ? (
          <EmptyState
            title="Contract events unavailable"
            description="Retry once the read-only ORBIT TRUST API responds."
          />
        ) : eventsRes.data.length === 0 ? (
          <EmptyState
            title="No contract events indexed"
            description="No Soroban Testnet events exist in this snapshot."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">Contract</th>
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">Event Type</th>
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">Ledger</th>
                  <th className="whitespace-nowrap py-2 font-medium">Stellar Expert (Testnet)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {eventsRes.data.map((ev, i) => (
                  <tr key={String(ev.id ?? i)}>
                    <td className="whitespace-nowrap py-2 pr-3 font-medium text-slate-200">
                      {String(ev.contract_name)}
                    </td>
                    <td className="whitespace-nowrap py-2 pr-3">
                      <Badge tone="info">{String(ev.event_type)}</Badge>
                    </td>
                    <td className="whitespace-nowrap py-2 pr-3 font-mono tabular-nums text-slate-400">
                      {String(ev.ledger_sequence)}
                    </td>
                    <td className="whitespace-nowrap py-2">
                      <StellarExplorerLink type="tx" value={String(ev.tx_hash ?? '')} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      </div>

      <details id="unsigned-intents" className="snapshot scroll-mt-24">
        <summary>Unsigned requests · awaiting signature</summary>
        <Card
          title={`Pending Unsigned API Transaction Intents (${txRes.error ? '—' : txRes.data.length})`}
          description="IMPORTANT: AWAITING_SIGNATURE records are unsigned API development intents — they are NOT confirmed Stellar transactions."
          className="mt-6"
        >
          {txRes.error ? (
            <EmptyState
              title="Transaction intents unavailable"
              description="Retry once the read-only ORBIT TRUST API responds."
            />
          ) : txRes.data.length === 0 ? (
            <EmptyState
              title="No API transaction intents recorded"
              description="No unsigned transaction intents exist in this snapshot."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3 font-medium">Method</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 font-medium">Target Contract</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {txRes.data.slice(0, 20).map((t, i) => (
                    <tr key={String(t.id ?? i)}>
                      <td className="py-2 pr-3 font-mono text-slate-200">{String(t.method)}</td>
                      <td className="py-2 pr-3">
                        <Badge tone={t.status === 'CONFIRMED' ? 'success' : 'warning'}>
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
      </details>
    </div>
  );
}
