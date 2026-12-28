import React from 'react';
import Link from 'next/link';
import { formatXlm, getServerOrbitClient, isJudgeMode, safeQuery } from '@/lib/orbit';
import { ApiRecoveryNotice } from '@/components/ui/ApiRecoveryNotice';
import {
  Badge,
  Card,
  EmptyState,
  MetricCard,
  PageHeader,
  StellarExplorerLink,
} from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

type Phase4Evidence = {
  executedAt?: string;
  agreement?: { amountStroops?: string; releaseTxHash?: string; settlementLedger?: number };
};
type Phase5Evidence = {
  contractId?: string;
  onChainVerifications?: {
    ed25519?: { txHash: string; ledger: number };
    mlDsa44?: { txHash: string; ledger: number };
    groth16Bn254?: { txHash: string; ledger: number };
  };
};
type Phase6Evidence = {
  receipt?: { amount?: string; transactionHash?: string; ledger?: number; receiptId?: string };
};
type Phase7Evidence = {
  contractId?: string;
  verifiedOnChainSummary?: { total_records?: number; total_settled_amount?: string };
  transactions?: {
    recordCompletion?: { txHash: string; ledger: number };
    recordPaymentSettlement?: { txHash: string; ledger: number };
    recordDisputeOutcome?: { txHash: string; ledger: number };
  };
};

export default async function DashboardPage() {
  const judge = isJudgeMode();
  const orbit = getServerOrbitClient();

  const [
    netRes,
    contractsRes,
    idxRes,
    agentsRes,
    agreementsRes,
    receiptsRes,
    repRes,
    eventsRes,
    txRes,
    phase4Res,
    proofRes,
    payDemoRes,
    repDemoRes,
  ] = await Promise.all([
    safeQuery(() => orbit.network.getInfo(), null),
    safeQuery(() => orbit.network.getContracts(), null),
    safeQuery(() => orbit.network.getIndexerStatus(), null),
    safeQuery(() => orbit.agents.list({ limit: 50 }), []),
    safeQuery(() => orbit.agreements.list({ limit: 50 }), []),
    safeQuery(() => orbit.receipts.list({ limit: 50 }), []),
    safeQuery(() => orbit.reputation.getAnalytics(), null),
    safeQuery(() => orbit.transactions.getEvents({ limit: 12 }), []),
    safeQuery(() => orbit.transactions.list({ limit: 50 }), []),
    safeQuery(() => orbit.agentRuntime.getDemoEvidence(), null),
    safeQuery(() => orbit.proofs.getProofVerifierEvidence(), null),
    safeQuery(() => orbit.payments.getDemoEvidence(), null),
    safeQuery(() => orbit.reputation.getDemoEvidence(), null),
  ]);

  const totalIndexed =
    typeof idxRes.data?.totalIndexedEvents === 'number' ? idxRes.data.totalIndexedEvents : null;
  const verifiedRepCount =
    typeof repRes.data?.totalVerifiedRecords === 'number' ? repRes.data.totalVerifiedRecords : null;
  const contractEntries = contractsRes.data ? Object.entries(contractsRes.data.contracts) : [];

  const phase4 = phase4Res.data as Phase4Evidence | null;
  const proofEv = proofRes.data as Phase5Evidence | null;
  const payDemo = payDemoRes.data as Phase6Evidence | null;
  const repDemo = repDemoRes.data as Phase7Evidence | null;

  const escrowStroops = phase4?.agreement?.amountStroops ? BigInt(phase4.agreement.amountStroops) : null;
  const x402Stroops = payDemo?.receipt?.amount ? BigInt(payDemo.receipt.amount) : null;
  const combinedSettlementXlm =
    escrowStroops !== null && x402Stroops !== null ? formatXlm(escrowStroops + x402Stroops) : '—';

  const failedSections: string[] = [];
  if (netRes.error) failedSections.push('live RPC status');
  if (contractsRes.error) failedSections.push('contract manifest');
  if (idxRes.error || eventsRes.error) failedSections.push('indexed events');
  if (repRes.error) failedSections.push('reputation analytics');
  if (phase4Res.error || proofRes.error || payDemoRes.error || repDemoRes.error) {
    failedSections.push('historical evidence');
  }
  if (agentsRes.error || agreementsRes.error || txRes.error || receiptsRes.error) {
    failedSections.push('snapshot records');
  }

  const awaitingSigCount = txRes.error
    ? null
    : txRes.data.filter((t) => String(t.status) === 'AWAITING_SIGNATURE').length;

  return (
    <div>
      <PageHeader
        title="Protocol Overview"
        subtitle={
          judge
            ? 'Verified historical Stellar Testnet evidence (2026-12-16) separated clearly from historical API development records and current RPC health.'
            : 'Live Stellar Testnet infrastructure metrics, deployed Soroban contracts, and indexed agent activity.'
        }
        badge={
          netRes.data
            ? `Live RPC · Protocol ${netRes.data.protocolVersion} · Ledger ${netRes.data.latestLedger}`
            : judge
              ? 'Live RPC Unavailable'
              : 'API Offline'
        }
      />

      {failedSections.length > 0 ? <ApiRecoveryNotice sections={failedSections} /> : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label={judge ? 'Contracts in Manifest' : 'Live Soroban Contracts'}
          value={contractsRes.error ? '—' : contractEntries.length}
          sublabel="Stellar Testnet · Protocol 30"
        />
        <MetricCard
          label="Historical Indexed Events"
          value={idxRes.error || totalIndexed === null ? '—' : totalIndexed}
          sublabel={
            receiptsRes.error
              ? 'x402 receipts unavailable'
              : `${receiptsRes.data.length} confirmed x402 receipt${receiptsRes.data.length === 1 ? '' : 's'}`
          }
        />
        <MetricCard
          label="Verified Settlements"
          value={phase4Res.error || payDemoRes.error ? '—' : combinedSettlementXlm}
          sublabel={
            phase4Res.error || payDemoRes.error || escrowStroops === null || x402Stroops === null
              ? 'Settlement breakdown unavailable'
              : `${formatXlm(escrowStroops)} escrow + ${formatXlm(x402Stroops)} x402 (historical)`
          }
        />
        <MetricCard
          label="Confirmed Reputation Records"
          value={repRes.error || verifiedRepCount === null ? '—' : verifiedRepCount}
          sublabel="reputation-score-v1 · off-chain derived"
        />
      </div>

      <Card
        title="Verified Historical Stellar Testnet Evidence (2026-12-16)"
        description="Authoritative on-chain milestones recorded against Protocol 30 Testnet contracts. Historical Testnet links may expire after future SDF Testnet resets."
        className="mt-6"
      >
        <div className="grid gap-3 md:grid-cols-2">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-900/60 bg-slate-950/60 px-3.5 py-2.5 text-xs">
            <div>
              <div className="font-medium text-slate-100">Phase 4 Escrow Release (TrustEscrow)</div>
              <div className="text-slate-400">
                {formatXlm(phase4?.agreement?.amountStroops)} · Ledger{' '}
                {phase4?.agreement?.settlementLedger ?? '—'}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              {phase4?.agreement?.releaseTxHash && phase4.agreement.settlementLedger && escrowStroops !== null ? (
                <Badge tone="success">Verified Historical</Badge>
              ) : (
                <Badge>Evidence unavailable</Badge>
              )}
              {phase4?.agreement?.releaseTxHash ? (
                <StellarExplorerLink type="tx" value={phase4.agreement.releaseTxHash} />
              ) : null}
            </div>
          </div>

          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-900/60 bg-slate-950/60 px-3.5 py-2.5 text-xs">
            <div>
              <div className="font-medium text-slate-100">Phase 6 x402 V2 Settlement (XLM SAC)</div>
              <div className="text-slate-400">
                {formatXlm(payDemo?.receipt?.amount)} · Ledger {payDemo?.receipt?.ledger ?? '—'}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              {payDemo?.receipt?.transactionHash && payDemo.receipt.ledger && x402Stroops !== null ? (
                <Badge tone="success">Verified Historical</Badge>
              ) : (
                <Badge>Evidence unavailable</Badge>
              )}
              {payDemo?.receipt?.transactionHash ? (
                <StellarExplorerLink type="tx" value={payDemo.receipt.transactionHash} />
              ) : null}
            </div>
          </div>

          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-900/60 bg-slate-950/60 px-3.5 py-2.5 text-xs">
            <div>
              <div className="font-medium text-slate-100">Ed25519 Signature Verification</div>
              <div className="text-slate-400">
                ProofVerifier · Ledger {proofEv?.onChainVerifications?.ed25519?.ledger ?? '—'}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              {proofEv?.onChainVerifications?.ed25519?.txHash && proofEv.onChainVerifications.ed25519.ledger ? (
                <Badge tone="info">On-Chain Proof</Badge>
              ) : (
                <Badge>Evidence unavailable</Badge>
              )}
              {proofEv?.onChainVerifications?.ed25519?.txHash ? (
                <StellarExplorerLink type="tx" value={proofEv.onChainVerifications.ed25519.txHash} />
              ) : null}
            </div>
          </div>

          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-900/60 bg-slate-950/60 px-3.5 py-2.5 text-xs">
            <div>
              <div className="font-medium text-slate-100">ML-DSA-44 (NIST FIPS 204) Verification</div>
              <div className="text-slate-400">
                ProofVerifier · Ledger {proofEv?.onChainVerifications?.mlDsa44?.ledger ?? '—'}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              {proofEv?.onChainVerifications?.mlDsa44?.txHash && proofEv.onChainVerifications.mlDsa44.ledger ? (
                <Badge tone="info">On-Chain Proof</Badge>
              ) : (
                <Badge>Evidence unavailable</Badge>
              )}
              {proofEv?.onChainVerifications?.mlDsa44?.txHash ? (
                <StellarExplorerLink type="tx" value={proofEv.onChainVerifications.mlDsa44.txHash} />
              ) : null}
            </div>
          </div>

          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-900/60 bg-slate-950/60 px-3.5 py-2.5 text-xs">
            <div>
              <div className="font-medium text-slate-100">Groth16 BN254 ZK Proof Verification</div>
              <div className="text-slate-400">
                ProofVerifier · Ledger {proofEv?.onChainVerifications?.groth16Bn254?.ledger ?? '—'}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              {proofEv?.onChainVerifications?.groth16Bn254?.txHash && proofEv.onChainVerifications.groth16Bn254.ledger ? (
                <Badge tone="info">On-Chain Proof</Badge>
              ) : (
                <Badge>Evidence unavailable</Badge>
              )}
              {proofEv?.onChainVerifications?.groth16Bn254?.txHash ? (
                <StellarExplorerLink
                  type="tx"
                  value={proofEv.onChainVerifications.groth16Bn254.txHash}
                />
              ) : null}
            </div>
          </div>

          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-indigo-900/60 bg-slate-950/60 px-3.5 py-2.5 text-xs">
            <div>
              <div className="font-medium text-slate-100">ReputationRegistry Confirmed Records</div>
              <div className="text-slate-400">
                {repDemo?.verifiedOnChainSummary?.total_records ?? '—'} records ·{' '}
                {formatXlm(repDemo?.verifiedOnChainSummary?.total_settled_amount)} total settled
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              {repDemo?.transactions?.recordCompletion?.txHash && repDemo.verifiedOnChainSummary?.total_records != null ? (
                <Badge tone="indigo">Historical Records</Badge>
              ) : (
                <Badge>Evidence unavailable</Badge>
              )}
              {repDemo?.transactions?.recordCompletion?.txHash ? (
                <StellarExplorerLink
                  type="tx"
                  value={repDemo.transactions.recordCompletion.txHash}
                />
              ) : null}
            </div>
          </div>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card
          title="Deployed Soroban Contracts (Manifest — Stellar Testnet)"
          description="Authoritative on-chain enforcement layer verified during Protocol 30 deployment."
        >
          {contractEntries.length === 0 ? (
            <EmptyState
              title="Contract manifest unavailable"
              description="Retry once the read-only ORBIT TRUST API responds."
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
          title="Recent Historical Indexed Soroban Events"
          description="Contract events synced from Stellar Testnet via StellarEventIndexer (snapshot 2026-12-16)."
        >
          {eventsRes.data.length === 0 ? (
            <EmptyState
              title="No indexed events loaded"
              description="Retry once the read-only ORBIT TRUST API responds."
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

      <Card
        title="Data Provenance: Live RPC vs. Snapshot Development Records"
        description="Explicit separation between verified blockchain history, live network telemetry, and unconfirmed API development rows."
        className="mt-6"
      >
        <div className="grid gap-4 text-xs sm:grid-cols-3">
          <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200">Live RPC Network Health</span>
              <Badge tone={netRes.data ? 'success' : 'warning'}>
                {netRes.data ? String(netRes.data.status) : 'Unavailable'}
              </Badge>
            </div>
            <p className="mt-1.5 text-slate-400">
              {netRes.data
                ? `Protocol ${netRes.data.protocolVersion} · Latest ledger ${netRes.data.latestLedger}`
                : 'Current Stellar Testnet RPC health could not be queried.'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200">Historical API Dev Records</span>
              <Badge tone="neutral">Snapshot</Badge>
            </div>
            <p className="mt-1.5 text-slate-400">
              {agentsRes.error || agreementsRes.error
                ? 'Snapshot counts unavailable.'
                : `${agentsRes.data.length} pending agent records · ${agreementsRes.data.length} CREATED agreements (not settled on-chain).`}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200">Pending Unsigned Intents</span>
              <Badge tone="warning">AWAITING_SIGNATURE</Badge>
            </div>
            <p className="mt-1.5 text-slate-400">
              {awaitingSigCount === null
                ? 'Intent count unavailable.'
                : `${awaitingSigCount} unsigned API transaction intent${awaitingSigCount === 1 ? '' : 's'} — not confirmed on Stellar.`}
            </p>
          </div>
        </div>
      </Card>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Link
          href="/payments"
          className="rounded-xl border border-slate-800 bg-[#0d1424] p-4 transition-colors hover:border-sky-700"
        >
          <div className="text-sm font-semibold text-slate-100">x402 V2 Agentic Payments →</div>
          <p className="mt-1 text-xs text-slate-400">
            Inspect verified historical HTTP 402 settlements, immutable receipts, and MPP status.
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
