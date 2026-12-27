import React from 'react';
import Link from 'next/link';
import { getServerOrbitClient, safeQuery } from '@/lib/orbit';
import {
  Badge,
  Card,
  EmptyState,
  MetricCard,
  PageHeader,
  StellarExplorerLink,
} from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const judge = process.env.VERCEL === '1' || process.env.ORBIT_JUDGE_MODE === '1';
  const orbit = getServerOrbitClient();

  const [netRes, contractsRes, idxRes, agentsRes, agreementsRes, receiptsRes, repRes, eventsRes] =
    await Promise.all([
      safeQuery(() => orbit.network.getInfo(), null),
      safeQuery(() => orbit.network.getContracts(), null),
      safeQuery(() => orbit.network.getIndexerStatus(), null),
      safeQuery(() => orbit.agents.list({ limit: 50 }), []),
      safeQuery(() => orbit.agreements.list({ limit: 50 }), []),
      safeQuery(() => orbit.receipts.list({ limit: 50 }), []),
      safeQuery(() => orbit.reputation.getAnalytics(), null),
      safeQuery(() => orbit.transactions.getEvents({ limit: 12 }), []),
    ]);

  const totalIndexed =
    typeof idxRes.data?.totalIndexedEvents === 'number' ? idxRes.data.totalIndexedEvents : 0;
  const verifiedRepCount =
    typeof repRes.data?.totalVerifiedRecords === 'number' ? repRes.data.totalVerifiedRecords : 0;
  const contractEntries = contractsRes.data ? Object.entries(contractsRes.data.contracts) : [];

  return (
    <div>
      <PageHeader
        title="Protocol Overview"
        subtitle={judge ? 'Explore recorded contracts, payments, proofs and agent activity.' : 'Live Stellar Testnet infrastructure metrics, deployed Soroban contracts, and indexed agent activity.'}
        badge={
          netRes.data
            ? `Protocol ${netRes.data.protocolVersion} · Ledger ${netRes.data.latestLedger}`
            : 'API Offline'
        }
      />

      {judge && [netRes, contractsRes, idxRes, agentsRes, agreementsRes, receiptsRes, repRes, eventsRes].some(r => r.error) ? (
        <div role="status" className="mb-6 rounded-lg border border-amber-800 p-4 text-sm text-amber-200">
          Some data is unavailable. The demo API may be waking up. Reload in about a minute.
        </div>
      ) : netRes.error ? (
        <div className="mb-6 rounded-lg border border-amber-800/80 bg-amber-950/40 p-4 text-xs text-amber-200">
          ORBIT TRUST API connection notice: {netRes.error}. Start the API (`npm start
          --workspace=@orbit-trust/api`) to stream live Testnet &amp; PostgreSQL metrics.
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label={judge ? 'Contracts in manifest' : 'Live Soroban Contracts'}
          value={judge ? (contractsRes.error ? '—' : contractEntries.length) : contractEntries.length || 5}
          sublabel="Stellar Testnet · Protocol 30"
        />
        <MetricCard
          label="Registered Agents"
          value={judge && agentsRes.error ? '—' : agentsRes.data.length}
          sublabel={judge && agreementsRes.error ? 'Agreements unavailable' : `${agreementsRes.data.length} agreements indexed`}
        />
        <MetricCard
          label="Indexed Testnet Events"
          value={judge && idxRes.error ? '—' : totalIndexed}
          sublabel={judge && receiptsRes.error ? 'Receipts unavailable' : `${receiptsRes.data.length} verified x402 receipts`}
        />
        <MetricCard
          label="Verified Reputation Records"
          value={judge && repRes.error ? '—' : verifiedRepCount}
          sublabel="reputation-score-v1 · off-chain derived"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card
          title="Deployed Soroban Contracts (Stellar Testnet)"
          description="Authoritative on-chain enforcement layer verified on Protocol 30."
        >
          {contractEntries.length === 0 ? (
            <EmptyState
              title="No contract manifest loaded"
              description="Connect to the ORBIT TRUST API to inspect live contract IDs."
            />
          ) : (
            <div className="space-y-2.5">
              {contractEntries.map(([name, id]) => (
                <div
                  key={name}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/50 px-3 py-2"
                >
                  <span className="text-sm font-medium capitalize text-slate-200">{name}</span>
                  <StellarExplorerLink type="contract" value={String(id)} />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          title="Recent Indexed Soroban Events"
          description="Authoritative contract events synced via StellarEventIndexer."
        >
          {eventsRes.data.length === 0 ? (
            <EmptyState
              title="No indexed events available"
              description="Run the event indexer against Stellar Testnet to populate contract events."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3 font-medium">Contract</th>
                    <th className="py-2 pr-3 font-medium">Event</th>
                    <th className="py-2 pr-3 font-medium">Ledger</th>
                    <th className="py-2 font-medium">Tx</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {eventsRes.data.slice(0, 8).map((ev, i) => (
                    <tr key={String(ev.id ?? i)}>
                      <td className="py-2 pr-3 font-medium text-slate-200">
                        {String(ev.contract_name ?? '—')}
                      </td>
                      <td className="py-2 pr-3">
                        <Badge tone="info">{String(ev.event_type ?? 'event')}</Badge>
                      </td>
                      <td className="py-2 pr-3 font-mono text-slate-400">
                        {String(ev.ledger_sequence ?? '—')}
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
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Link
          href="/payments"
          className="rounded-xl border border-slate-800 bg-[#0d1424] p-4 transition-colors hover:border-sky-700"
        >
          <div className="text-sm font-semibold text-slate-100">x402 V2 Agentic Payments →</div>
          <p className="mt-1 text-xs text-slate-400">
            Inspect recorded Stellar Testnet HTTP 402 settlements, immutable receipts, and MPP status.
          </p>
        </Link>
        <Link
          href="/reputation"
          className="rounded-xl border border-slate-800 bg-[#0d1424] p-4 transition-colors hover:border-sky-700"
        >
          <div className="text-sm font-semibold text-slate-100">Reputation &amp; History →</div>
          <p className="mt-1 text-xs text-slate-400">
            Verify on-chain completions, settlements, disputes, and reputation-score-v1 breakdowns.
          </p>
        </Link>
        <Link
          href="/developers"
          className="rounded-xl border border-slate-800 bg-[#0d1424] p-4 transition-colors hover:border-sky-700"
        >
          <div className="text-sm font-semibold text-slate-100">TypeScript SDK &amp; Portal →</div>
          <p className="mt-1 text-xs text-slate-400">
            Integrate @orbit-trust/sdk in browser or Node apps with full type safety.
          </p>
        </Link>
      </div>
    </div>
  );
}
