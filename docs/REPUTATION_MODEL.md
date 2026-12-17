# ORBIT TRUST — Reputation Model & Limitations

## 1. On-Chain Truth vs. Off-Chain Score
- **Authoritative Layer (`ReputationRegistry`):** Stores immutable records (`EscrowAgreement`, `PaymentSettlement`, `DisputeResolution`, `Refund`, etc.) submitted strictly by admin-authorized issuers with 7-bit source permission masks. Enforces `SelfRatingForbidden`, `DuplicateSourceRecord`, and immutable linked superseding (`supersede_record`).
- **Derived Layer (`reputation-score-v1`, `packages/shared/src/reputation.ts`):** Computes bounded integer basis-point scores (`0..=10000`, `authoritative: false`) with explicit weights (`30%` completion, `25%` settlement, `20%` evidence integrity, `15%` dispute resolution, `10%` counterparty diversity) and sample-size confidence dampening (`INSUFFICIENT_HISTORY`, `LOW_CONFIDENCE` max `67.5%`, `MODERATE_CONFIDENCE` max `85.0%`, `HIGH_CONFIDENCE` requires `>= 10` records and `>= 3` counterparties).

## 2. Anti-Sybil & Honest Limitations
- Automated detectors flag `SELF_RATING_ATTEMPT`, `COUNTERPARTY_CONCENTRATION` (`>= 80%`), `LOW_VALUE_FARMING` (`< 0.01 XLM` avg), and `CIRCULAR_COUNTERPARTY_ACTIVITY` (`>= 3` reciprocal edges) as `SUSPICIOUS_PATTERN` — never auto-labeling `VERIFIED_VIOLATION`.
- Unresolved disputes are process states, not proof of guilt.
- Permissionless agent registration means Sybil identity creation cannot be eliminated solely by scoring; external identity attestations are a planned post-hackathon enhancement.
