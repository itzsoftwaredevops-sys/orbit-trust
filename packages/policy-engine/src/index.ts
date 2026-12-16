export interface SpendingPolicySnapshot {
  policyIdHex: string;
  agentIdHex: string;
  status: 'ACTIVE' | 'PAUSED' | 'REVOKED';
  allowedAsset: string;
  maxPerTx: bigint;
  maxCumulative: bigint;
  spentAmount: bigint;
  reservedAmount: bigint;
  allowedCounterparties: string[];
  validFromMs: number;
  expiresAtMs: number;
}

export interface SpendRequestInput {
  asset: string;
  counterparty: string;
  amount: bigint;
  nowMs?: number;
}

export interface PolicyEvaluationResult {
  allowed: boolean;
  reasons: string[];
  remainingCumulative: bigint;
  authoritative: false;
  enforcementLayer: 'OFF_CHAIN_PREFLIGHT';
}

/**
 * Deterministic off-chain policy pre-flight evaluator mirroring PolicyManager rules.
 * Explicitly non-authoritative: on-chain PolicyManager remains the sole financial authority.
 */
export function evaluateSpendingPolicy(
  policy: SpendingPolicySnapshot,
  req: SpendRequestInput
): PolicyEvaluationResult {
  const reasons: string[] = [];
  const now = req.nowMs ?? Date.now();

  if (policy.status !== 'ACTIVE') {
    reasons.push(`POLICY_${policy.status}`);
  }
  if (now < policy.validFromMs) {
    reasons.push('POLICY_NOT_YET_ACTIVE');
  }
  if (now >= policy.expiresAtMs) {
    reasons.push('POLICY_EXPIRED');
  }
  if (req.asset !== policy.allowedAsset) {
    reasons.push('ASSET_NOT_ALLOWED');
  }
  if (
    policy.allowedCounterparties.length > 0 &&
    !policy.allowedCounterparties.includes(req.counterparty)
  ) {
    reasons.push('COUNTERPARTY_NOT_ALLOWED');
  }
  if (req.amount <= 0n) {
    reasons.push('INVALID_AMOUNT');
  }
  if (req.amount > policy.maxPerTx) {
    reasons.push('EXCEEDS_PER_TX_LIMIT');
  }

  const used = policy.spentAmount + policy.reservedAmount;
  const remaining = policy.maxCumulative > used ? policy.maxCumulative - used : 0n;
  if (used + req.amount > policy.maxCumulative) {
    reasons.push('EXCEEDS_CUMULATIVE_LIMIT');
  }

  return {
    allowed: reasons.length === 0,
    reasons,
    remainingCumulative: remaining,
    authoritative: false,
    enforcementLayer: 'OFF_CHAIN_PREFLIGHT',
  };
}
