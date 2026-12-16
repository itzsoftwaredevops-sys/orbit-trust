# ORBIT TRUST — Reputation Architecture (Phase 7)

## 1. Two-Layer Trust Boundary

| Layer | Component | Authority | Responsibilities |
|---|---|---|---|
| **Layer A — On-Chain Evidence** | `ReputationRegistry` Soroban Contract (`CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5`) | **Authoritative** | Admin initialization, trusted issuer registry (active/suspended/revoked + source-type bitmask), immutable reputation records, duplicate `(agent_id, source_type, source_id)` prevention, self-rating rejection, authorized superseding, bounded pagination (`1..=50`), contract events |
| **Layer B — Off-Chain Index & Scoring** | `event-indexer`, PostgreSQL (`0003_reputation_registry.sql`), `packages/shared/src/reputation.ts`, `apps/api`, `apps/web` | **Derived / Non-Authoritative** | Replay-safe Soroban event indexing, RPC transaction verification, explainable `reputation-score-v1` basis-points scoring, sample-size confidence dampening, Anti-Sybil pattern flags, leaderboard & Trust Explorer UI |

## 2. Source Types & Outcome Semantics

Source types and outcomes are kept strictly distinct:

- **Source Types (`ReputationSourceType`):** `EscrowAgreement` (bit 0), `PaymentSettlement` (bit 1), `VerifiedExecution` (bit 2), `DisputeResolution` (bit 3), `Refund` (bit 4), `Cancellation` (bit 5), `VerifiedFailure` (bit 6).
- **Outcomes (`ReputationOutcome`):** `Completed`, `Settled`, `Disputed`, `ResolvedForBuyer`, `ResolvedForProvider`, `Refunded`, `Cancelled`, `Failed`.
- **Immutability:** Records are never deleted or overwritten. Corrections append a new superseding record via `supersede_record(...)` while preserving the original record and setting `original.superseded_by = Some(new_record_id)`.

## 3. Issuer Authorization Model

- Only the contract admin (`orbit-deployer` on Testnet) may register, suspend, or permanently revoke issuers.
- Every issuer carries an explicit `allowed_sources_mask: u32` bitmask (`0x01..=0x7F`).
- Every write verifies `issuer.require_auth()`, `IssuerStatus::Active`, and `(allowed_sources_mask & source_type.permission_bit()) != 0`.
- Permanently revoked issuers (`IssuerStatus::Revoked`) cannot be re-activated.
