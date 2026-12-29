import React from 'react';
import { formatXlm, getServerOrbitClient, safeQuery } from '@/lib/orbit';
import { ApiRecoveryNotice } from '@/components/ui/ApiRecoveryNotice';
import { LiveReputationLookup } from '@/components/workbenches/LiveReputationLookup';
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
    verifiedOnChainSummary?: { total_settled_amount?: string; total_records?: number };
    transactions?: {
      recordCompletion?: { txHash: string; ledger: number };
      recordPaymentSettlement?: { txHash: string; ledger: number };
      recordDisputeOutcome?: { txHash: string; ledger: number };
    };
  } | null;

  const failedSections: string[] = [];
  if (analyticsRes.error) failedSections.push('reputation analytics');
  if (leaderboardRes.error) failedSections.push('reputation leaderboard');
  if (demoRes.error) failedSections.push('on-chain reputation evidence');

  return (
    <div>
      <PageHeader
        title="Reputation & Verifiable Agent History"
        subtitle="Review confirmed outcomes and see how they contribute to an advisory score."
        badge="authoritative: false (Derived Score)"
        action={{ label: 'Inspect confirmed history', href: '#verified-reputation' }}
      />

      {failedSections.length > 0 ? <ApiRecoveryNotice sections={failedSections} /> : null}

      <LiveReputationLookup />

      <div id="verified-reputation" tabIndex={-1} className="grid scroll-mt-24 gap-4 outline-none sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Confirmed Records"
          value={
            analyticsRes.error || typeof analyticsRes.data?.totalVerifiedRecords !== 'number'
              ? '—'
              : analyticsRes.data.totalVerifiedRecords
          }
          sublabel="Historical Stellar Testnet"
        />
        <MetricCard
          label="Verified Agents"
          value={
            analyticsRes.error || typeof analyticsRes.data?.agentsWithVerifiedReputation !== 'number'
              ? '—'
              : analyticsRes.data.agentsWithVerifiedReputation
          }
          sublabel="With >= 1 confirmed record"
        />
        <MetricCard
          label="Completions / Settlements"
          value={
            analyticsRes.error || !analyticsRes.data
              ? '—'
              : `${String(analyticsRes.data.totalCompletions ?? '—')} / ${String(analyticsRes.data.totalSettlements ?? '—')}`
          }
          sublabel="Escrow + x402 V2 (1.5 XLM)"
        />
        <MetricCard
          label="Flagged Under Review"
          value={
            analyticsRes.error || typeof analyticsRes.data?.suspiciousPatternsUnderReview !== 'number'
              ? '—'
              : analyticsRes.data.suspiciousPatternsUnderReview
          }
          sublabel="Anti-Sybil classifier"
        />
      </div>

      <Card
        title="Transparent Verified Leaderboard (reputation-score-v1)"
        description="Ranked strictly from confirmed, non-superseded, deduplicated on-chain records (saved snapshot 2026-12-16). Derived scores are non-authoritative."
        className="mt-6"
      >
        {leaderboardRes.error ? (
          <EmptyState
            title="Leaderboard unavailable"
            description="Retry once the read-only ORBIT TRUST API responds."
          />
        ) : leaderboardRes.data.length === 0 ? (
          <EmptyState
            title="No verified agents on leaderboard"
            description="No confirmed ReputationRegistry records exist in this snapshot."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">Agent ID</th>
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">Derived Score</th>
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">Confidence Tier</th>
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">Anti-Sybil</th>
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">Verified Records</th>
                  <th className="whitespace-nowrap py-2 font-medium">Settled Volume</th>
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
                      {formatXlm(row.totalSettledStroops)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card
          title="Verified Historical ReputationRegistry Transactions (2026-12-16)"
          description={
            demo?.verifiedOnChainSummary
              ? `${demo.verifiedOnChainSummary.total_records} confirmed records · ${formatXlm(demo.verifiedOnChainSummary.total_settled_amount)} total settled`
              : 'Historical Testnet records may be affected by future SDF Testnet resets.'
          }
        >
          {demo?.contractId ? (
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">ReputationRegistry Contract</span>
                <StellarExplorerLink type="contract" value={demo.contractId} />
              </div>
              {demo.transactions?.recordCompletion ? (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Escrow Completion (Ledger {demo.transactions.recordCompletion.ledger})</span>
                  <StellarExplorerLink type="tx" value={demo.transactions.recordCompletion.txHash} />
                </div>
              ) : null}
              {demo.transactions?.recordPaymentSettlement ? (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">x402 Settlement (Ledger {demo.transactions.recordPaymentSettlement.ledger})</span>
                  <StellarExplorerLink type="tx" value={demo.transactions.recordPaymentSettlement.txHash} />
                </div>
              ) : null}
              {demo.transactions?.recordDisputeOutcome ? (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Dispute Resolution (Ledger {demo.transactions.recordDisputeOutcome.ledger})</span>
                  <StellarExplorerLink type="tx" value={demo.transactions.recordDisputeOutcome.txHash} />
                </div>
              ) : null}
            </div>
          ) : (
            <EmptyState
              title="On-chain reputation evidence unavailable"
              description="Retry once the read-only ORBIT TRUST API responds."
            />
          )}
        </Card>

        <Card title="Scoring Methodology & Disclaimer">
          <p className="text-xs leading-relaxed text-slate-300">
            {String(
              methodologyRes.data?.disclaimer ??
                'reputation-score-v1 computes bounded basis-point scores (0..=10000) with sample-size confidence dampening and Anti-Sybil pattern detection. Derived scores are non-authoritative.'
            )}
          </p>
        </Card>
      </div>
    </div>
  );
}
