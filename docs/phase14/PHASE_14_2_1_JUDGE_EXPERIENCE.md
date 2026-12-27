# ORBIT TRUST — Phase 14.2.1 Judge Experience Improvements

- **Date:** `2026-12-28`
- **Scope:** Read-only judge dashboard (`apps/dashboard`) and SDK/API cold-start resilience (`packages/api-client`, `packages/sdk`).

## 1. Four-Tier Data Provenance Model

Every judge-facing view now distinguishes four data categories cleanly:

1. **Verified Historical Stellar Testnet Activity (`2026-12-16`)** — canonical evidence from `deployments/testnet/` plus matched `contract_events`, `payment_receipts`, and `reputation_records`.
2. **Historical API Development Records (Snapshot)** — earlier local API development records (`13` `PENDING` agents, `18` `CREATED` agreements, `13` policies), clearly labeled as unconfirmed on-chain.
3. **Pending Unsigned Transaction Intents (`AWAITING_SIGNATURE`)** — `41` unsigned API transaction intents, explicitly disclosed as **not** confirmed Stellar transactions.
4. **Current Live Stellar Testnet RPC Health** — live protocol version, latest ledger, and health status queried from `https://soroban-testnet.stellar.org`.

## 2. Route-by-Route Changes

- **`/` (Overview):** Top metrics (`5` contracts, `47` historical events, `1.5 XLM` verified settlements, `3` confirmed reputation records) with `—` fallbacks on API errors; dedicated **Verified Historical Stellar Testnet Evidence (2026-12-16)** card covering escrow release, x402 settlement, Ed25519, ML-DSA-44, Groth16 BN254, and ReputationRegistry; **Data Provenance** card separating live RPC health, snapshot dev records, and `AWAITING_SIGNATURE` intents.
- **`/agents`:** Separates **ResearchBot (`BUYER`)** and **DataAgent (`PROVIDER`)** with registration tx links from the `13` `PENDING (NOT ON-CHAIN)` API snapshot rows (hides `Metadata URI` in judge mode).
- **`/policies`:** Highlights ResearchBot's verified `PolicyManager` policy (`2 XLM`/tx, `5 XLM` cumulative, 3 tx links) above the `13` snapshot API policy records.
- **`/agreements`:** Highlights the 6-stage `ResearchBot → DataAgent` `1.0 XLM` `TrustEscrow` lifecycle (`CREATED → FUNDED → IN_PROGRESS → EVIDENCE_SUBMITTED → APPROVED → SETTLED`) above the `18` pre-funding `CREATED` snapshot rows.
- **`/payments`:** Relabels `0.5 XLM` x402 V2 settlement (`HTTP 409 PAYMENT_REPLAY_DETECTED`) as verified historical Testnet evidence alongside honest `stellarMethodSupported: false` MPP disclosure and `1` persisted receipt.
- **`/proofs`:** Relabels `Ed25519` (`6279249`), `ML-DSA-44` (`6279251`), and `Groth16 BN254` (`6279253`) as verified historical on-chain records with cryptographic scope and Testnet reset disclosures.
- **`/reputation`:** Shows `—` on errors (never misleading `0`), preserves `authoritative: false` derived score disclosure (`79.33%`, `MODERATE_CONFIDENCE`), and labels the 3 `ReputationRegistry` transactions as verified historical records.
- **`/transactions`:** Fetches up to `50` historical contract events (`47` loaded) and clearly separates `41` `AWAITING_SIGNATURE` unsigned API intents with warning badges.
- **`/settings`:** Separates live Stellar Testnet RPC health from read-only demo & historical evidence boundaries (`2026-12-16` snapshot, SDF Testnet reset note, Mainnet guard).

## 3. Cold-Start Resilience & Recovery UX

- Added `ApiRecoveryNotice.tsx` (`role="status"`, manual **Retry now** button via `router.refresh()`, zero background keep-alive polling).
- Added `loading.tsx` dark-theme streaming skeleton.
- Added bounded safe GET-only cold-start retries in `OrbitHttpClient` (including non-JSON HTML 502/503 responses) and judge-mode defaults in `createOrbitTrustFromEnv` (`timeoutMs: 18_000`, `maxRetries: 2`, `retryDelayMs: 1_500`).
- Verified live degraded mode (port `4000` stopped) → `ApiRecoveryNotice` + `—` rendered cleanly with HTTP `200`, followed by full recovery once the API restarted.

## 4. Visual Inspection Status

- **SSR HTML & Responsive Structure Verification:** **PASS** on all 9 routes (`overflow-x-auto` table wrappers, `lg:hidden` mobile nav markers, `/login` → `307 /`, zero secrets/URIs/error banners).
- **Interactive Chrome Desktop/Mobile Screenshots:** **Not completed** — Chrome remote debugging (`C:\Users\HP\AppData\Local\Google\Chrome\User Data\DevToolsActivePort`) was unavailable (`ENOENT`) on this host. Re-run in Chrome with remote debugging enabled (or against the preview deployment) to capture desktop (`1440×900`) and mobile (`390×844`) screenshots before final public release.
