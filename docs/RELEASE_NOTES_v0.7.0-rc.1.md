# ORBIT TRUST — Release Notes `v0.7.0-rc.1`

**Phase:** Phase 7 — `ReputationRegistry`, Verifiable Agent History, Trust Scoring & Reputation Integrity  
**Network:** Stellar Testnet (`Test SDF Network ; September 2015`, Protocol `30`)  
**Release Type:** Local Release Candidate (`v0.7.0-rc.1` — NOT pushed to GitHub; NOT deployed to Mainnet)

## Highlights

- **All 5 ORBIT TRUST Soroban Contracts Live on Stellar Testnet:**
  - Implemented and deployed `ReputationRegistry` (`CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5`, `21,186 B` optimized WASM, SHA-256 `897439f8ebba3ffd7e72882b32539b9e17a1575cc3ff2c45e27371dae85b7bc4`, 20 exported functions).
  - Enforces admin initialization, issuer lifecycle (active, suspended, permanently revoked) with 7-bit source-type permission masks, self-rating rejection (`SelfRatingForbidden`), unique `(agent_id, source_type, source_id)` deduplication (`DuplicateSourceRecord`), immutable historical records with linked authorized superseding (`supersede_record`), safe checked arithmetic, and bounded pagination (`1..=50`).
- **Live Stellar Testnet Verification (`deployments/testnet/phase7-reputation-evidence.json`):**
  - Linked `TrustEscrow` (`CDBYNK75...WWZX`), authorized issuer `orbit-deployer`, and recorded 3 real cross-phase verifiable outcomes for `DataAgent`:
    - Phase 4 Escrow Completion (`1.0 XLM`, Tx `e9d6657e...`, Ledger `6279977`)
    - Phase 6 x402 V2 Payment Settlement (`0.5 XLM`, Tx `224dbb7f...`, Ledger `6279978`)
    - Dispute Resolution (`ResolvedForProvider`, Tx `c39db8a2...`, Ledger `6279979`)
  - Verified on-chain negative tests: unauthorized issuer and duplicate source record both rejected on-chain (`SIMULATION_FAILED`).
- **PostgreSQL Migration & 5-Contract Replay-Safe Event Indexer:**
  - Added reversible `0003_reputation_registry.sql` / `.down.sql` (`reputation_issuers`, `reputation_records`, `agent_reputation_summaries`, `reputation_score_snapshots`, `reputation_flags`; checksum `150255380b4a`).
  - Extended `services/event-indexer` to decode all 8 `ReputationRegistry` events (and 3 `ProofVerifier` events); live 5-contract backfill indexed **47 Testnet events** with **0 duplicates on replay**.
- **Deterministic Scoring (`reputation-score-v1`) & Anti-Sybil Engine (`packages/shared/src/reputation.ts`):**
  - Bounded integer basis-points scoring (`0..=10000`), sample-size confidence dampening (`INSUFFICIENT_HISTORY`, `LOW_CONFIDENCE`, `MODERATE_CONFIDENCE`, `HIGH_CONFIDENCE`), and Anti-Sybil pattern flags (`SELF_RATING_ATTEMPT`, `COUNTERPARTY_CONCENTRATION`, `LOW_VALUE_FARMING`, `CIRCULAR_COUNTERPARTY_ACTIVITY`) without auto-labeling unverified suspicions as `VERIFIED_VIOLATION`.
- **Reputation REST v1 APIs & Trust Explorer UI (`apps/api`, `apps/web`):**
  - Added 11 `/api/v1/reputation/*` endpoints including live RPC record verification (`/records/:recordId/verify`), transparent leaderboard, analytics, and methodology disclosure, plus the Reputation & Verifiable Agent History panel in `apps/web`.

## Known Limitations

- Reputation scores (`reputation-score-v1`) are deterministic off-chain metrics derived from on-chain records and are not an objective guarantee of future agent behavior.
- MPP (`MppProtocolAdapter`) reports `stellarMethodSupported: false` pending an official Stellar MPP method spec.
- Full Next.js dashboard polish and TypeScript SDK packaging are scheduled for Phase 8.
