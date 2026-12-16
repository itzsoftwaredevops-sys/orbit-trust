export const REPUTATION_SCORE_VERSION = 'reputation-score-v1' as const;

export type ReputationSourceType =
  | 'ESCROW_AGREEMENT'
  | 'PAYMENT_SETTLEMENT'
  | 'VERIFIED_EXECUTION'
  | 'DISPUTE_RESOLUTION'
  | 'REFUND'
  | 'CANCELLATION'
  | 'VERIFIED_FAILURE';

export type ReputationOutcome =
  | 'COMPLETED'
  | 'SETTLED'
  | 'DISPUTED'
  | 'RESOLVED_FOR_BUYER'
  | 'RESOLVED_FOR_PROVIDER'
  | 'REFUNDED'
  | 'CANCELLED'
  | 'FAILED';

export type ConfidenceTier =
  | 'INSUFFICIENT_HISTORY'
  | 'LOW_CONFIDENCE'
  | 'MODERATE_CONFIDENCE'
  | 'HIGH_CONFIDENCE';

export type AntiSybilClassification =
  | 'NORMAL'
  | 'LOW_CONFIDENCE'
  | 'SUSPICIOUS_PATTERN'
  | 'UNDER_REVIEW'
  | 'VERIFIED_VIOLATION';

export interface ReputationRecordInput {
  recordIdHex: string;
  agentIdHex: string;
  counterpartyIdHex: string | null;
  sourceType: ReputationSourceType;
  sourceIdHex: string;
  outcome: ReputationOutcome;
  evidenceHashHex: string;
  amountStroops: bigint;
  issuerAddress: string;
  ledgerSequence: number;
  verificationStatus: 'PENDING' | 'CONFIRMED' | 'RECONCILIATION_REQUIRED';
  supersededByRecordId?: string | null;
}

export interface ReputationFlag {
  flagType:
    | 'SELF_RATING_ATTEMPT'
    | 'COUNTERPARTY_CONCENTRATION'
    | 'LOW_VALUE_FARMING'
    | 'SINGLE_ISSUER_CONCENTRATION'
    | 'CIRCULAR_COUNTERPARTY_ACTIVITY'
    | 'INSUFFICIENT_SAMPLE_SIZE';
  severity: 'INFO' | 'WARNING';
  message: string;
  details: Record<string, string | number | boolean>;
}

export interface ReputationScoreResult {
  scoreVersion: typeof REPUTATION_SCORE_VERSION;
  agentIdHex: string;
  authoritative: false;
  enforcementLayer: 'OFF_CHAIN_DERIVED';
  compositeScoreBps: number; // 0..=10000
  rawScoreBps: number; // 0..=10000 before sample-size confidence dampening
  confidenceTier: ConfidenceTier;
  confidenceWeightBps: number;
  antiSybilClassification: AntiSybilClassification;
  verifiedRecordCount: number;
  uniqueCounterparties: number;
  totalSettledStroops: string;
  components: {
    completionReliabilityBps: number;
    settlementReliabilityBps: number;
    evidenceIntegrityBps: number;
    disputeResolutionBps: number;
    counterpartyDiversityBps: number;
  };
  counts: {
    completions: number;
    settlements: number;
    disputes: number;
    resolvedForBuyer: number;
    resolvedForProvider: number;
    refunds: number;
    cancellations: number;
    failures: number;
  };
  flags: ReputationFlag[];
  methodologyNote: string;
}

const HEX_64 = /^[0-9a-fA-F]{64}$/;

function ratioBps(numerator: number, denominator: number, defaultWhenZero = 0): number {
  if (denominator <= 0) return defaultWhenZero;
  return Math.min(10000, Math.max(0, Math.floor((numerator * 10000) / denominator)));
}

/**
 * Deterministic, versioned, bounded-integer reputation scoring and Anti-Sybil engine.
 * Never counts unconfirmed, superseded, duplicate-source, or self-rated records.
 * Explicitly non-authoritative: on-chain ReputationRegistry records remain the source of truth.
 */
export function computeReputationScore(
  agentIdHex: string,
  records: ReputationRecordInput[],
  options: { reciprocalEdgeCount?: number } = {}
): ReputationScoreResult {
  const normalizedAgent = agentIdHex.toLowerCase();
  const seenSources = new Set<string>();
  const validRecords: ReputationRecordInput[] = [];
  const flags: ReputationFlag[] = [];

  let selfRatingAttempts = 0;

  for (const r of records) {
    if (r.agentIdHex.toLowerCase() !== normalizedAgent) continue;
    if (r.verificationStatus !== 'CONFIRMED') continue;
    if (r.supersededByRecordId) continue;
    if (r.amountStroops < 0n) continue;

    if (r.counterpartyIdHex && r.counterpartyIdHex.toLowerCase() === normalizedAgent) {
      selfRatingAttempts++;
      continue;
    }

    const sourceKey = `${r.sourceType}:${r.sourceIdHex.toLowerCase()}`;
    if (seenSources.has(sourceKey)) continue;
    seenSources.add(sourceKey);
    validRecords.push(r);
  }

  if (selfRatingAttempts > 0) {
    flags.push({
      flagType: 'SELF_RATING_ATTEMPT',
      severity: 'WARNING',
      message: 'Excluded self-rated records from score calculation',
      details: { excludedCount: selfRatingAttempts },
    });
  }

  const counts = {
    completions: 0,
    settlements: 0,
    disputes: 0,
    resolvedForBuyer: 0,
    resolvedForProvider: 0,
    refunds: 0,
    cancellations: 0,
    failures: 0,
  };

  let validEvidenceCount = 0;
  let totalSettledStroops = 0n;
  const counterpartyCounts = new Map<string, number>();
  const issuerSet = new Set<string>();

  for (const r of validRecords) {
    if (HEX_64.test(r.evidenceHashHex)) {
      validEvidenceCount++;
    }
    if (r.counterpartyIdHex) {
      const cp = r.counterpartyIdHex.toLowerCase();
      counterpartyCounts.set(cp, (counterpartyCounts.get(cp) ?? 0) + 1);
    }
    issuerSet.add(r.issuerAddress);

    switch (r.outcome) {
      case 'COMPLETED':
        counts.completions++;
        totalSettledStroops += r.amountStroops;
        break;
      case 'SETTLED':
        counts.settlements++;
        totalSettledStroops += r.amountStroops;
        break;
      case 'DISPUTED':
        counts.disputes++;
        break;
      case 'RESOLVED_FOR_BUYER':
        counts.resolvedForBuyer++;
        break;
      case 'RESOLVED_FOR_PROVIDER':
        counts.resolvedForProvider++;
        break;
      case 'REFUNDED':
        counts.refunds++;
        break;
      case 'CANCELLED':
        counts.cancellations++;
        break;
      case 'FAILED':
        counts.failures++;
        break;
    }
  }

  const verifiedRecordCount = validRecords.length;
  const uniqueCounterparties = counterpartyCounts.size;

  // Component scores in bounded integer basis points (0..=10000)
  const completionReliabilityBps = ratioBps(
    counts.completions,
    counts.completions + counts.failures,
    0
  );
  const settlementReliabilityBps = ratioBps(
    counts.completions + counts.settlements,
    counts.completions + counts.settlements + counts.failures,
    0
  );
  const evidenceIntegrityBps = ratioBps(validEvidenceCount, verifiedRecordCount, 0);
  // Disputes alone are process states, not proven guilt; neutral 10000 when 0 disputes
  const disputeTotal = counts.disputes + counts.resolvedForBuyer + counts.resolvedForProvider;
  const disputeResolutionBps =
    disputeTotal === 0
      ? 10000
      : ratioBps(counts.resolvedForProvider * 2 + counts.disputes, disputeTotal * 2, 10000);
  const diversityTarget = Math.max(1, Math.min(5, verifiedRecordCount));
  const counterpartyDiversityBps =
    verifiedRecordCount === 0 ? 0 : ratioBps(uniqueCounterparties, diversityTarget, 0);

  // Sample-size confidence tier
  let confidenceTier: ConfidenceTier = 'INSUFFICIENT_HISTORY';
  let confidenceWeightBps = 0;
  if (verifiedRecordCount >= 10 && uniqueCounterparties >= 3) {
    confidenceTier = 'HIGH_CONFIDENCE';
    confidenceWeightBps = 10000;
  } else if (verifiedRecordCount >= 3) {
    confidenceTier = 'MODERATE_CONFIDENCE';
    confidenceWeightBps = 7000;
  } else if (verifiedRecordCount >= 1) {
    confidenceTier = 'LOW_CONFIDENCE';
    confidenceWeightBps = 3500;
  }

  if (verifiedRecordCount < 3) {
    flags.push({
      flagType: 'INSUFFICIENT_SAMPLE_SIZE',
      severity: 'INFO',
      message: 'Agent has limited verified history; confidence dampening is applied',
      details: { verifiedRecordCount, minimumForModerate: 3 },
    });
  }

  // Anti-Sybil pattern checks (never automatically labels as VERIFIED_VIOLATION)
  let suspiciousCount = 0;
  if (verifiedRecordCount >= 4 && uniqueCounterparties > 0) {
    const maxFromSingleCp = Math.max(...counterpartyCounts.values());
    const concentrationBps = ratioBps(maxFromSingleCp, verifiedRecordCount, 0);
    if (concentrationBps >= 8000) {
      suspiciousCount++;
      flags.push({
        flagType: 'COUNTERPARTY_CONCENTRATION',
        severity: 'WARNING',
        message: 'High concentration of verified records with a single counterparty (>= 80%)',
        details: { concentrationBps, uniqueCounterparties, verifiedRecordCount },
      });
    }
  }

  const economicRecords = counts.completions + counts.settlements;
  if (economicRecords >= 5) {
    const avgStroops = totalSettledStroops / BigInt(economicRecords);
    if (avgStroops < 100_000n) {
      suspiciousCount++;
      flags.push({
        flagType: 'LOW_VALUE_FARMING',
        severity: 'WARNING',
        message: 'Repeated micro-value settlements (< 0.01 XLM avg) detected',
        details: { economicRecords, avgStroops: avgStroops.toString() },
      });
    }
  }

  if (verifiedRecordCount >= 5 && issuerSet.size === 1) {
    flags.push({
      flagType: 'SINGLE_ISSUER_CONCENTRATION',
      severity: 'INFO',
      message: 'All verified records originate from a single authorized issuer',
      details: { issuerCount: issuerSet.size, verifiedRecordCount },
    });
  }

  if ((options.reciprocalEdgeCount ?? 0) >= 3) {
    suspiciousCount++;
    flags.push({
      flagType: 'CIRCULAR_COUNTERPARTY_ACTIVITY',
      severity: 'WARNING',
      message: 'Repeated reciprocal or circular counterparty interactions detected',
      details: { reciprocalEdgeCount: options.reciprocalEdgeCount ?? 0 },
    });
  }

  let antiSybilClassification: AntiSybilClassification = 'NORMAL';
  if (suspiciousCount > 0 || selfRatingAttempts > 0) {
    antiSybilClassification = 'SUSPICIOUS_PATTERN';
  } else if (verifiedRecordCount < 3) {
    antiSybilClassification = 'LOW_CONFIDENCE';
  }

  // Weighted raw score (sum of weights = 100): 30 + 25 + 20 + 15 + 10
  const rawScoreBps =
    verifiedRecordCount === 0
      ? 0
      : Math.floor(
          (completionReliabilityBps * 30 +
            settlementReliabilityBps * 25 +
            evidenceIntegrityBps * 20 +
            disputeResolutionBps * 15 +
            counterpartyDiversityBps * 10) /
            100
        );

  // Dampen raw score by sample-size confidence: multiplier in [0.50, 1.00]
  const dampenerBps = 5000 + Math.floor(confidenceWeightBps / 2);
  const compositeScoreBps =
    verifiedRecordCount === 0 ? 0 : Math.floor((rawScoreBps * dampenerBps) / 10000);

  return {
    scoreVersion: REPUTATION_SCORE_VERSION,
    agentIdHex: normalizedAgent,
    authoritative: false,
    enforcementLayer: 'OFF_CHAIN_DERIVED',
    compositeScoreBps,
    rawScoreBps,
    confidenceTier,
    confidenceWeightBps,
    antiSybilClassification,
    verifiedRecordCount,
    uniqueCounterparties,
    totalSettledStroops: totalSettledStroops.toString(),
    components: {
      completionReliabilityBps,
      settlementReliabilityBps,
      evidenceIntegrityBps,
      disputeResolutionBps,
      counterpartyDiversityBps,
    },
    counts,
    flags,
    methodologyNote:
      'reputation-score-v1: deterministic off-chain metric derived strictly from confirmed, non-superseded on-chain ReputationRegistry records with sample-size confidence dampening. Not an objective guarantee of trustworthiness.',
  };
}
