# ORBIT TRUST — Phase 14.2.1 Security Review

- **Date:** `2026-12-28`
- **Branch:** `feat/phase-14-judge-hosting`
- **Scope:** Local pre-deployment hardening for read-only public judge mode (`ORBIT_JUDGE_MODE=1` / `RENDER=true` / `VERCEL=1`).

## 1. Facilitator Secret Guard Ordering Fix

- **Previous finding (Phase 14.2 Section K.2):** `apps/api/src/app.ts` previously instantiated `new OrbitStellarX402Facilitator(...)` before checking `ORBIT_JUDGE_MODE`, causing malformed credentials to raise `invalid checksum` before reaching the judge-mode guard.
- **Remediation:** Moved the `judgeMode && config.payment.facilitatorSecretKey?.trim()` check **before** `new Pool(...)` and **before** `new OrbitStellarX402Facilitator(...)`, and gated facilitator construction with `!judgeMode`.
- **Verification:** `scripts/judge/hardening.test.mjs` verifies that under `ORBIT_JUDGE_MODE=1` (and under `RENDER=true`):
  - A valid ephemeral keypair (`Keypair.random().secret()`) throws exactly `Remove the facilitator key in judge mode` with zero key leakage.
  - A malformed credential string throws the exact same sanitized error message with zero string leakage and zero checksum/internal trace exposure.

## 2. Explicit Public Column Projections (Zero `SELECT *` in Judge Mode)

`apps/api/src/judge.ts` exports `JUDGE_PUBLIC_COLUMNS` matching `scripts/judge/data.mjs` 1:1. When `judgeMode` is active, all six list/read endpoints use explicit projections instead of `SELECT *`:

- `GET /api/v1/agents` → `id, agent_id_hex, owner_public_key, status, chain_status, created_at`
- `GET /api/v1/agents/:id/policies` → `id, agent_id, policy_id_hex, status, max_per_tx, max_cumulative, allowed_asset, expires_at, created_at`
- `GET /api/v1/agreements` → `id, agreement_id_hex, state, payment_amount, buyer_owner, provider_owner, created_at`
- `GET /api/v1/transactions` → `id, method, status, contract_id, created_at`
- `GET /api/v1/events` → `id, contract_name, event_type, ledger_sequence, tx_hash, indexed_at`
- `GET /api/v1/payments/receipts` → `receipt_id, protocol, protocol_version, amount, ledger_sequence, settlement_status, transaction_hash, confirmed_at`

Already-explicit endpoints (`indexer/status`, `reputation/analytics`, `reputation/leaderboard`) continue to project only approved public columns.

**Verification:** In-process Fastify injection audit passed against **both** the full local development DB (`INJECTION_AUDIT_FULL_DEV_DB=PASS`) and an isolated temporary 9-table judge schema (`INJECTION_AUDIT_ISOLATED_JUDGE_SCHEMA=PASS`), confirming zero exposure of `user_id`, `metadata_uri`, `metadata_hash_hex`, `key_commitment_hex`, `password_hash`, `token_hash`, `raw_xdr`, `payload_json`, `raw_requirements_json`, `raw_settlement_json`, `email`, or `source_public_key`.

## 3. Sanitized Phase 4 Evidence Endpoint

Added `GET /api/v1/agent-runtime/demo-evidence` to the judge-mode allowlist (mutating methods remain blocked with `404 JUDGE_READ_ONLY`). In judge mode, `sanitizePhase4EvidenceForJudge()` strips `metadataUri`, `storageUri` (`local://...`), and raw signed `envelope` payloads, returning only verifiable public identifiers, transaction hashes, ledgers, amounts, commitment hash, and verification summary.

## 4. Cold-Start Resilience & Mutation Safety

- `packages/api-client/src/http.ts` adds configurable `retryDelayMs` and retries non-JSON responses (e.g., Render cold-start HTML 502/503 pages) **strictly for safe `GET` requests** (`method === 'GET' && !opts.isFinancialMutation`).
- Financial mutations are **never** retried automatically; timeouts continue to throw `SettlementUnknownError`.
- `packages/sdk/src/server.ts` applies bounded judge-mode defaults (`timeoutMs: 18_000`, `maxRetries: 2`, `retryDelayMs: 1_500`) with zero artificial keep-alive traffic.
- `ApiRecoveryNotice` provides a manual user-triggered **Retry now** button (`router.refresh()`) and displays `—` instead of `0` when metrics are unavailable.

## 5. Remaining Risks

- Render Free sleeps after 15 minutes idle (~60s cold wake time); the initial load after sleep may still show `ApiRecoveryNotice` until the user retries once `/ready` wakes.
- Hosted cloud services (Neon, Render, Vercel, Spaceship DNS) remain unprovisioned until separately approved.
- Historical Stellar Testnet explorer links remain subject to SDF Testnet resets.
