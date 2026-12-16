# ORBIT TRUST — Anti-Sybil & Reputation Manipulation Defense

## 1. On-Chain Enforcement (`ReputationRegistry`)

- **Self-Rating Forbidden:** `counterparty_id == Some(agent_id)` reverts with `ReputationError::SelfRatingForbidden`.
- **Duplicate Record & Source Protection:** Unique `record_id` (`RecordAlreadyExists`) and unique `(agent_id, source_type, source_id)` composite storage key (`DuplicateSourceRecord`).
- **Authorized Issuers Only:** Unregistered, suspended, revoked, or wrong-source-bitmask callers revert on-chain.
- **No History Deletion:** Adverse records cannot be deleted; authorized corrections append a linked superseding record.

## 2. Off-Chain Pattern Detection (`packages/shared/src/reputation.ts`)

| Flag | Trigger Condition | Classification Impact |
|---|---|---|
| `SELF_RATING_ATTEMPT` | Any self-rated input encountered | Record excluded; `SUSPICIOUS_PATTERN` |
| `COUNTERPARTY_CONCENTRATION` | `>= 4` verified records and `>= 80%` from a single counterparty | `SUSPICIOUS_PATTERN` |
| `LOW_VALUE_FARMING` | `>= 5` economic records with average `< 100,000` stroops (`0.01 XLM`) | `SUSPICIOUS_PATTERN` |
| `CIRCULAR_COUNTERPARTY_ACTIVITY` | `>= 3` reciprocal/circular counterparty edges | `SUSPICIOUS_PATTERN` |
| `SINGLE_ISSUER_CONCENTRATION` | `>= 5` verified records from 1 issuer | Informational flag (`INFO`) |

## 3. Honest Classification Boundary

Automated detectors **never** assign `VERIFIED_VIOLATION`. Suspected wash-trading or collusion is classified as `SUSPICIOUS_PATTERN` or `UNDER_REVIEW` until an authorized, evidence-backed review concludes.
