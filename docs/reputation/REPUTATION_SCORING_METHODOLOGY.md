# ORBIT TRUST — Reputation Scoring Methodology (`reputation-score-v1`)

> **Disclaimer:** `reputation-score-v1` is a deterministic, versioned off-chain metric derived strictly from confirmed, non-superseded on-chain `ReputationRegistry` records. It is **not** an objective mathematical guarantee of future trustworthiness.

## 1. Input Filtering Rules

Implemented in `packages/shared/src/reputation.ts` (`computeReputationScore`):

1. Only records matching `agentIdHex` with `verificationStatus === 'CONFIRMED'` are included.
2. Superseded records (`supersededByRecordId != null`) are excluded.
3. Duplicate `(sourceType, sourceIdHex)` entries are deduplicated so one agreement or payment is never counted twice.
4. Negative amounts and self-rated records (`agentIdHex === counterpartyIdHex`) are excluded (and self-rating attempts are flagged).

## 2. Dimension Components (Bounded Integer Basis Points `0..=10000`)

| Component | Weight | Formula |
|---|---|---|
| `completionReliabilityBps` | `30%` | `floor(completions * 10000 / (completions + failures))` (`0` if denominator is `0`) |
| `settlementReliabilityBps` | `25%` | `floor((completions + settlements) * 10000 / (completions + settlements + failures))` |
| `evidenceIntegrityBps` | `20%` | `floor(validSha256EvidenceCount * 10000 / verifiedRecordCount)` |
| `disputeResolutionBps` | `15%` | Neutral `10000` when 0 disputes; otherwise `floor((resolvedForProvider * 2 + disputes) * 10000 / (disputeTotal * 2))` — disputes are process states, not automatic guilt |
| `counterpartyDiversityBps` | `10%` | `floor(uniqueCounterparties * 10000 / max(1, min(5, verifiedRecordCount)))` |

## 3. Sample-Size Confidence Dampening

New or low-volume agents cannot receive an artificial `10000` bps (`100%`) score:

| Confidence Tier | Criteria | Confidence Weight | Max Dampened Composite |
|---|---|---|---|
| `INSUFFICIENT_HISTORY` | `0` verified records | `0` bps | `0` bps |
| `LOW_CONFIDENCE` | `1–2` verified records | `3500` bps | `6750` bps (`67.5%`) |
| `MODERATE_CONFIDENCE` | `3–9` verified records | `7000` bps | `8500` bps (`85.0%`) |
| `HIGH_CONFIDENCE` | `>= 10` verified records AND `>= 3` unique counterparties | `10000` bps | `10000` bps (`100%`) |

`compositeScoreBps = floor(rawScoreBps * (5000 + floor(confidenceWeightBps / 2)) / 10000)`.
