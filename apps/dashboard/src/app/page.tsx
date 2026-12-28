import React from 'react';
import Link from 'next/link';
import { ArrowRight, Bot, ExternalLink, FileCheck2, Scale, ShieldCheck } from 'lucide-react';
import { formatXlm, getServerOrbitClient, isJudgeMode, safeQuery } from '@/lib/orbit';
import { ApiRecoveryNotice } from '@/components/ui/ApiRecoveryNotice';
import { EscrowWalkthrough, type WalkthroughStep } from '@/components/interactive/EscrowWalkthrough';
import { LiveChainVerifier } from '@/components/interactive/LiveChainVerifier';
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
  buyer?: { registrationTxHash?: string; registrationLedger?: number };
  policy?: { createTxHash?: string; authorizeSpendTxHash?: string };
  agreement?: {
    amountStroops?: string;
    submitEvidenceTxHash?: string;
    releaseTxHash?: string;
    settlementLedger?: number;
  };
  steps?: Array<{ step?: string; txHash?: string; ledger?: number }>;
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

  const findPhase4Ledger = (stepName: string) =>
    phase4?.steps?.find((s) => s.step === stepName)?.ledger ?? null;

  const walkthroughSteps: WalkthroughStep[] = [
    {
      id: 'identity',
      number: 1,
      shortTitle: 'Identity',
      title: 'Agent Identity & Key Commitment',
      contract: 'AgentRegistry',
      enforcementLayer: 'SOROBAN_CONTRACT',
      summary:
        'ResearchBot (Buyer) and DataAgent (Provider) register unique 32-byte IDs bound to their Stellar owners and SHA-256 Ed25519 key commitments on-chain.',
      attackBlocked:
        'Revoked agents cannot be silently reactivated or spoof ownership to regain spending authorization.',
      errorCode: 'Contract Error #105',
      txHash: phase4?.buyer?.registrationTxHash ?? null,
      ledger: phase4?.buyer?.registrationLedger ?? null,
    },
    {
      id: 'policy',
      number: 2,
      shortTitle: 'Policy',
      title: 'Programmable Spending Guardrails',
      contract: 'PolicyManager',
      enforcementLayer: 'SOROBAN_CONTRACT',
      summary:
        'Buyer delegates bounded authority: 2.0 XLM max per transaction, 5.0 XLM cumulative quota, and XLM SAC asset restriction—enforced strictly on-chain, never solely by the backend.',
      attackBlocked:
        'Any spend request exceeding the cumulative quota or referencing a revoked policy is rejected on-chain.',
      errorCode: 'Contract Error #205 / #212',
      txHash: phase4?.policy?.createTxHash ?? null,
      ledger: findPhase4Ledger('create_buyer_policy'),
    },
    {
      id: 'escrow',
      number: 3,
      shortTitle: '1.0 XLM Escrow',
      title: 'Conditional Escrow Custody & Release',
      contract: 'TrustEscrow',
      enforcementLayer: 'SOROBAN_CONTRACT',
      summary:
        'ResearchBot funds 1.0 XLM into TrustEscrow (CREATED → FUNDED → IN_PROGRESS → EVIDENCE_SUBMITTED → APPROVED → SETTLED). Funds release only after independent buyer approval.',
      attackBlocked:
        'Double settlement and unauthorized release calls fail deterministically on-chain via strict CEI state guards.',
      errorCode: 'Contract Error #312',
      txHash: phase4?.agreement?.releaseTxHash ?? null,
      ledger: phase4?.agreement?.settlementLedger ?? null,
      amountLabel: '1.0 XLM Settled',
    },
    {
      id: 'evidence',
      number: 4,
      shortTitle: 'Evidence',
      title: 'Signed Execution Evidence Commitment',
      contract: 'TrustEscrow',
      enforcementLayer: 'ED25519 + SOROBAN',
      summary:
        'DataAgent canonicalizes its structured deliverable, hashes it with SHA-256, signs with its registered Ed25519 key, and commits the hash on-chain to the agreement.',
      attackBlocked:
        'Modifying even 1 byte of delivered JSON breaks the SHA-256 commitment and Ed25519 signature verification before payout.',
      errorCode: 'Signature / Hash Mismatch',
      txHash: phase4?.agreement?.submitEvidenceTxHash ?? null,
      ledger: findPhase4Ledger('submit_signed_evidence'),
    },
    {
      id: 'proofs',
      number: 5,
      shortTitle: 'P30 Proofs',
      title: 'Native Protocol 30 Cryptographic Verification',
      contract: 'ProofVerifier',
      enforcementLayer: 'SOROBAN_HOST_CRYPTO',
      summary:
        'Executes native Soroban Protocol 30 host functions for Ed25519, post-quantum NIST FIPS 204 ML-DSA-44 attestations, and Groth16 BN254 spending-limit zero-knowledge proofs.',
      attackBlocked:
        'Tampered Groth16 public inputs (#411), replayed proof IDs (#403), and modified ML-DSA-44 signatures fail on-chain.',
      errorCode: 'Error #403 / #411',
      txHash: proofEv?.onChainVerifications?.groth16Bn254?.txHash ?? null,
      ledger: proofEv?.onChainVerifications?.groth16Bn254?.ledger ?? null,
    },
    {
      id: 'x402',
      number: 6,
      shortTitle: '0.5 XLM x402',
      title: 'HTTP 402 Machine-to-Machine Settlement',
      contract: 'XLM SAC (@x402/stellar)',
      enforcementLayer: 'X402_V2 + STELLAR_RPC',
      summary:
        'ResearchBot hits a paid HTTP resource, receives PAYMENT-REQUIRED (402), checks its spending policy, signs Soroban SEP-41 auth, settles 0.5 XLM on Testnet, and gets an RPC-verified receipt.',
      attackBlocked:
        'Replaying an already-consumed PAYMENT-SIGNATURE header is rejected deterministically before touching Stellar.',
      errorCode: 'HTTP 409 PAYMENT_REPLAY_DETECTED',
      txHash: payDemo?.receipt?.transactionHash ?? null,
      ledger: payDemo?.receipt?.ledger ?? null,
      amountLabel: '0.5 XLM Paid',
    },
    {
      id: 'reputation',
      number: 7,
      shortTitle: 'Reputation',
      title: 'Immutable On-Chain Reputation Provenance',
      contract: 'ReputationRegistry',
      enforcementLayer: 'SOROBAN + OFF_CHAIN_SCORE',
      summary:
        'Authorized issuers record escrow completions, x402 settlements, and dispute outcomes on-chain (1.5 XLM total). reputation-score-v1 computes a non-authoritative, sample-dampened score.',
      attackBlocked:
        'Unregistered issuers (#5) and duplicate source-event records (#10) are rejected on-chain to prevent reputation inflation.',
      errorCode: 'Contract Error #5 / #10',
      txHash: repDemo?.transactions?.recordCompletion?.txHash ?? null,
      ledger: repDemo?.transactions?.recordCompletion?.ledger ?? null,
    },
  ];

  return (
    <div>
      {/* FULL-BLEED EDITORIAL LANDING HERO */}
      <section className="relative overflow-hidden border-b border-slate-800/80 bg-[#050912]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(14,165,233,0.20),transparent_50%),radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.18),transparent_48%),radial-gradient(ellipse_at_bottom_center,rgba(16,185,129,0.10),transparent_55%)]"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="success">
              {netRes.data
                ? `LIVE ON STELLAR TESTNET · PROTOCOL ${netRes.data.protocolVersion} · LEDGER ${netRes.data.latestLedger}`
                : 'LIVE ON STELLAR TESTNET · PROTOCOL 30'}
            </Badge>
            <Badge tone="indigo">Non-Custodial · Freighter &amp; 1-Click Testnet Wallet</Badge>
          </div>

          <h1 className="mt-6 max-w-4xl text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
            Trust Every Agent.{' '}
            <span className="bg-gradient-to-r from-sky-400 via-indigo-300 to-emerald-300 bg-clip-text text-transparent">
              Verify Every Action.
            </span>{' '}
            Settle Every Promise.
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Autonomous AI agents should never hold unrestricted private keys.{' '}
            <strong className="text-white">ORBIT TRUST</strong> is a live Soroban trust &amp;
            financial coordination protocol on Stellar where anyone can register agents, lock
            spending policies, fund conditional escrow, verify native ML-DSA-44 &amp; ZK proofs, and
            settle payments right now.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/agreements"
              data-tour="launch-escrow"
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-sky-500/20 transition-colors hover:bg-sky-400"
            >
              Launch Live Escrow Studio
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/agents"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-600/70 bg-emerald-950/50 px-5 py-3 text-sm font-semibold text-emerald-100 transition-colors hover:bg-emerald-900/50"
            >
              Register an Agent On-Chain
            </Link>
            <a
              href="#live-verifier"
              data-tour="verify-chain"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-sky-500 hover:text-white"
            >
              <ShieldCheck className="h-4 w-4 text-sky-400" aria-hidden="true" />
              Verify On-Chain
            </a>
            <a
              href="https://github.com/itzsoftwaredevops-sys/orbit-trust"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-sm font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-white"
            >
              GitHub
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>

          {/* 4 Live On-Chain Action Cards */}
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href="/agents"
              className="group rounded-2xl border border-slate-800/90 bg-[#0b1222]/90 p-5 transition-all hover:border-sky-500/70 hover:bg-[#0d172c]"
            >
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400">
                <Bot className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="mt-3 text-sm font-semibold text-white group-hover:text-sky-300">
                1. Register Agent On-Chain →
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Execute a real <code className="text-sky-300">AgentRegistry.register_agent</code> tx
                with your SHA-256 key commitment.
              </p>
            </Link>

            <Link
              href="/policies"
              className="group rounded-2xl border border-slate-800/90 bg-[#0b1222]/90 p-5 transition-all hover:border-indigo-500/70 hover:bg-[#0f1530]"
            >
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="mt-3 text-sm font-semibold text-white group-hover:text-indigo-300">
                2. Deploy Spending Policy →
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Enforce real per-tx &amp; cumulative XLM caps on{' '}
                <code className="text-indigo-300">PolicyManager</code>.
              </p>
            </Link>

            <Link
              href="/agreements"
              className="group rounded-2xl border border-slate-800/90 bg-[#0b1222]/90 p-5 transition-all hover:border-emerald-500/70 hover:bg-[#0a1d24]"
            >
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                <Scale className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="mt-3 text-sm font-semibold text-white group-hover:text-emerald-300">
                3. Fund &amp; Settle Escrow →
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Run all 6 stages of <code className="text-emerald-300">TrustEscrow</code> with
                real Buyer &amp; Provider Testnet wallets.
              </p>
            </Link>

            <Link
              href="/proofs"
              className="group rounded-2xl border border-slate-800/90 bg-[#0b1222]/90 p-5 transition-all hover:border-amber-500/70 hover:bg-[#191624]"
            >
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
                <FileCheck2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="mt-3 text-sm font-semibold text-white group-hover:text-amber-300">
                4. Verify Ed25519 On-Chain →
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Sign a message in browser and verify it natively on{' '}
                <code className="text-amber-300">ProofVerifier</code>.
              </p>
            </Link>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <PageHeader
          title="Protocol Overview"
          subtitle={
            judge
              ? 'Live Stellar Testnet contracts paired with verified historical evidence (2026-12-16) and live RPC telemetry.'
              : 'Live Stellar Testnet infrastructure metrics, deployed Soroban contracts, and indexed agent activity.'
          }
          badge={
            netRes.data
              ? `Live RPC · Protocol ${netRes.data.protocolVersion} · Ledger ${netRes.data.latestLedger}`
              : 'Live RPC Unavailable'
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

        <EscrowWalkthrough steps={walkthroughSteps} />

        <LiveChainVerifier />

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
                description="Retry once the ORBIT TRUST API responds."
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
                description="Retry once the ORBIT TRUST API responds."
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
      </div>
    </div>
  );
}
