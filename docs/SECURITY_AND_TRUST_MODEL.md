# ORBIT TRUST — Security & Trust Model Disclosure

> **Assurance Level:** Phase 9 (`v0.9.0-rc.1`) completed an internal independent-style security verification (**Verdict: `B — CONDITIONALLY PASSED`**). This is **not** a third-party external security audit or formal verification.

## 1. Authorization & Trust Boundaries

| Boundary | Enforcement Mechanism |
| :--- | :--- |
| **Financial Authority** | Exclusively Soroban contracts (`PolicyManager`, `TrustEscrow`, SEP-41 XLM SAC). Backend APIs cannot bypass `require_auth()`. |
| **Escrow State Integrity** | Providers cannot self-approve; double settlement and refund-after-settlement revert on-chain; token conservation holds across all outcomes. |
| **x402 Payment Replay Protection** | Deterministic SHA-256 hash of `PAYMENT-SIGNATURE` enforced via in-flight lock + PostgreSQL unique `payment_intents.payment_id` (replays return HTTP `409 PAYMENT_REPLAY_DETECTED`). |
| **Dashboard Sessions** | `HttpOnly`, `SameSite=Lax` cookies (`orbit_session`); logout revokes the PostgreSQL session via `/api/v1/auth/logout` (`FIND-002` remediated). Zero `localStorage` tokens, zero secret keys in browser bundles. |
| **API Hardening** | `scrypt` password hashing + `timingSafeEqual`, BOLA ownership checks, `256 KB` body limit, `15 req/min` per-route auth rate limit (`FIND-003`), `PATCH /api/v1/policies/:id` bounds validation (`FIND-001`). |
| **SDK Safety** | Safe `GET`-only retries; financial mutations never auto-retry and throw `SettlementUnknownError` on timeout; automatic Stellar secret (`S...`) redaction in errors/logs. |

## 2. Phase 9 Remediated Findings & Known Residual Risks

- **Remediated in Phase 9:** `FIND-001` (policy PATCH `maxPerTx <= maxCumulative`), `FIND-002` (Dashboard logout backend session revocation), `FIND-003` (auth per-route rate limit), `FIND-004` (`@fastify/swagger-ui` upgraded to `^6.1.5`), `FIND-005` (removed unused `drizzle-orm`).
- **Known Residual Dependency Concerns (Preserved Honestly):**
  1. `postcss <= 8.5.22` inside `next@15.5.31` (build-time compilation of developer-authored static CSS only; zero user-controlled CSS input; upstream fix requires breaking `next@16`).
  2. `zod < 4.6.6` (`GHSA-mrhx-c7xc-m3w5`, mitigated at runtime by Fastify's `256 KB` request body limit and bounded `.max()` schemas; upstream fix requires breaking `zod@4`).
- **Cryptographic & Protocol Limitations:** Groth16 BN254 uses a deterministic demonstration setup seed (not an MPC ceremony); ML-DSA-44 verifies contract-level attestations (Stellar network transaction signatures remain Ed25519); permissionless agent creation retains inherent Sybil limitations beyond the Anti-Sybil pattern classifier.

## 3. Recommended Pre-Mainnet Hardening
1. Commission an independent third-party Soroban smart-contract and cryptographic audit.
2. Run a multi-party trusted-setup ceremony for Groth16 circuits (or migrate to a transparent proof system).
3. Replace single-signer Testnet contract admin with multisig governance.
4. Upgrade to `next@16` and `zod@4` once upstream ecosystem compatibility (`@x402/core`) aligns.
