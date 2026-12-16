import React from 'react';
import { getServerOrbitClient, safeQuery } from '@/lib/orbit';
import { Badge, Card, EmptyState, MetricCard, PageHeader, StellarExplorerLink } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export default async function ReputationPage() {
  const orbit = getServerOrbitClient();
  const [analyticsRes, leaderboardRes, methodologyRes, demoRes] = await Promise.all([
    safeQuery(() => orbit.reputation.getAnalytics(), null),
    safeQuery(() => orbit.reputation.getLeaderboard({ minRecords: 1, limit: 25 }), []),
    safeQuery(() => orbit.reputation.getMethodology(), null),
    safeQuery(() => orbit.reputation.getDemoEvidence(), null),
  ]);

  const demo = demoRes.data as {
    contractId?: string;
    transactions?: {
      recordCompletion?: { txHash: string; ledger: number };
      recordPaymentSettlement?: { txHash: string; ledger: number };
      recordDisputeOutcome?: { txHash: string; ledger: number };
    };
  } | null;

  return (
    <div>
      <PageHeader
        title="Reputation & Verifiable Agent History"
        subtitle="On-chain ReputationRegistry records paired with transparent, sample-size-dampened off-chain scoring (reputation-score-v1)."
        badge="authoritative: false (Derived Score)"
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Verified Records"
          value={Number(analyticsRes.data?.totalVerifiedRecords ?? 0)}
          sublabel="Confirmed on Stellar Testnet"
        />
        <MetricCard
          label="Verified Agents"
          value={Number(analyticsRes.data?.agentsWithVerifiedReputation ?? 0)}
          sublabel="With >= 1 on-chain record"
        />
        <MetricCard
          label="Completions / Settlements"
          value={`${Number(analyticsRes.data?.totalCompletions ?? 0)} / ${Number(analyticsRes.data?.totalSettlements ?? 0)}`}
          sublabel="Escrow + x402 V2"
        />
        <MetricCard
          label="Flagged Under Review"
          value={Number(analyticsRes.data?.suspiciousPatternsUnderReview ?? 0)}
          sublabel="Anti-Sybil classifier"
        />
      </div>

      <Card
        title="Transparent Verified Leaderboard (reputation-score-v1)"
        description="Ranked strictly from confirmed, non-superseded, deduplicated on-chain records. Derived scores are non-authoritative."
        className="mt-6"
      >
        {leaderboardRes.data.length === 0 ? (
          <EmptyState
            title="No verified agents on leaderboard yet"
            description="Sync ReputationRegistry events via node scripts/run-phase7-indexer-sync.mjs."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Agent ID</th>
                  <th className="py-2 pr-3 font-medium">Derived Score</th>
                  <th className="py-2 pr-3 font-medium">Confidence Tier</th>
                  <th className="py-2 pr-3 font-medium">Anti-Sybil</th>
                  <th className="py-2 pr-3 font-medium">Verified Records</th>
                  <th className="py-2 font-medium">Settled Volume</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {leaderboardRes.data.map((row) => (
                  <tr key={row.agentIdHex}>
                    <td className="py-2.5 pr-3 font-mono text-sky-300">
                      {row.agentIdHex.slice(0, 16)}...
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-emerald-300">
                      {(row.compositeScoreBps / 100).toFixed(2)}% ({row.compositeScoreBps} bps)
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge tone="indigo">{row.confidenceTier}</Badge>
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge
                        tone={row.antiSybilClassification === 'NORMAL' ? 'success' : 'warning'}
                      >
                        {row.antiSybilClassification}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-200">
                      {row.verifiedRecordCount} ({row.uniqueCounterparties} cp)
                    </td>
                    <td className="py-2.5 font-mono text-slate-200">
                      {Number(row.totalSettledStroops) / 1e7} XLM
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="On-Chain ReputationRegistry Transactions">
          {demo?.contractId ? (
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">ReputationRegistry Contract</span>
                <StellarExplorerLink type="contract" value={demo.contractId} />
              </div>
              {demo.transactions?.recordCompletion ? (
                <div className="flex justify-between">
                  <span className="text-slate-400">Escrow Completion (Ledger {demo.transactions.recordCompletion.ledger})</span>
                  <StellarExplorerLink type="tx" value={demo.transactions.recordCompletion.txHash} />
                </div>
              ) : null}
              {demo.transactions?.recordPaymentSettlement ? (
                <div className="flex justify-between">
                  <span className="text-slate-400">x402 Settlement (Ledger {demo.transactions.recordPaymentSettlement.ledger})</span>
                  <StellarExplorerLink type="tx" value={demo.transactions.recordPaymentSettlement.txHash} />
                </div>
              ) : null}
              {demo.transactions?.recordDisputeOutcome ? (
                <div className="flex justify-between">
                  <span className="text-slate-400">Dispute Resolution (Ledger {demo.transactions.recordDisputeOutcome.ledger})</span>
                  <StellarExplorerLink type="tx" value={demo.transactions.recordDisputeOutcome.txHash} />
                </div>
              ) : null}
            </div>
          ) : (
            <EmptyState title="No on-chain evidence loaded" description="Ensure API is reachable." />
          )}
        </Card>

        <Card title="Scoring Methodology & Disclaimer">
          <p className="text-xs leading-relaxed text-slate-300">
            {String(
              methodologyRes.data?.disclaimer ??
                'reputation-score-v1 computes bounded basis-point scores (0..=10000) with sample-size confidence dampening and Anti-Sybil pattern detection.'
            )}
          </p>
        </Card>
      </div>
    </div>
  );
}
