# ORBIT TRUST — Release Notes `v0.9.0-rc.1`

**Phase:** Phase 9 — Independent Security Verification, Adversarial Assessment, Protocol Assurance & Release Readiness  
**Security Verdict:** **B — CONDITIONALLY PASSED** (Zero unresolved Critical/High findings affecting funds or authorization; documented upstream/design residual risks disclosed)  
**Release Type:** Local Release Candidate (`v0.9.0-rc.1` — NOT pushed to GitHub; NOT published to npm; NOT deployed to Mainnet)

## Security Remediations & Assurance Additions

- **API Hardening (`apps/api`):**
  - `FIND-001`: Enforced `BigInt(maxPerTx) <= BigInt(maxCumulative)` in `PATCH /api/v1/policies/:id` (returns HTTP `400 INVALID_LIMITS`).
  - `FIND-003`: Added stricter per-route rate limiting (`15 req/min`) to `/api/v1/auth/login` and `/api/v1/auth/register`.
- **Dashboard Session Security (`apps/dashboard`):**
  - `FIND-002`: Updated `/api/auth/logout` to revoke the active session in PostgreSQL via `orbit.auth.logout()` before clearing the `HttpOnly` `orbit_session` cookie.
- **Supply-Chain Cleanup:**
  - `FIND-004` & `FIND-005`: Upgraded `@fastify/swagger-ui` to `^6.1.5` and removed unused `drizzle-orm`, cutting `npm audit --omit=dev` findings from 9 down to 2 upstream major-breaking items (`postcss` build-time static CSS inside `next@15.5.31`, `zod@3` mitigated by Fastify 256 KB body limits).
- **Property-Based Fuzzing & Live Testnet Reconciliation:**
  - Added deterministic 700-case property-based fuzzing suite (`tests/security/phase9-property-fuzz.test.mjs`, seed `0x02B17700`) covering PolicyEngine arithmetic, Payment state machine, Canonical JSON / Ed25519 tamper resistance, and Reputation scoring invariants.
  - Added independent live Stellar Testnet RPC reconciliation script (`scripts/verify-phase9-testnet-reconciliation.mjs`) verifying all 5 deployed contracts (`version() === 1`), 5 flagship cross-phase transactions, and 0 PostgreSQL discrepancies (`deployments/testnet/phase9-reconciliation-evidence.json`).
