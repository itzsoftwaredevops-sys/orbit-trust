# ORBIT TRUST — Phase 11 Demo Rehearsal Report

**Rehearsal Date:** 2026-12-17  
**Environment:** Local PostgreSQL 19 (`127.0.0.1:5433`), Fastify REST v1 API, Next.js `15.5.31` production server, live Stellar Testnet RPC (`https://soroban-testnet.stellar.org`, Ledger `6289069`)

## Rehearsal Results

| Rehearsal Step | Command / Route Tested | Result | Latency / Notes |
| :--- | :--- | :--- | :--- |
| 1. Live Testnet RPC & 5 Contracts | Read-only Soroban RPC `version()` across all 5 contracts + 11 flagship txs | **PASS (5/5 contracts, 11/11 txs)** | `13s` total; Protocol `30` healthy |
| 2. Runnable SDK Examples | `node scripts/run-phase8-sdk-examples.mjs` | **PASS (3/3 examples)** | Verified `contractsCount: 5`, `totalIndexedEvents: 47`, `demoTxHash: 238d97d6...`, `compositeScoreBps: 7933`, `firstRecordRpcVerified: true` |
| 3. Live Next.js 15 Dashboard SSR | `tests/integration/phase8-fullstack.test.mjs` (`11` routes + `/api/auth/login` negative check) | **PASS (11/11 routes HTTP 200)** | `9.99s`; security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`), zero secret leakage, matching live Testnet data |
| 4. Rust Smart Contract Verification | `cargo test --workspace` | **PASS (38/38)** | `3.43s` |
| 5. Property Fuzzing & Security Regressions | `tests/security/phase9-property-fuzz.test.mjs` | **PASS (5/5, 700 seeded cases)** | Verified `FIND-001` regression + all financial/crypto/reputation invariants |

## Identified Live-Demo Risks & Mitigations
- **Risk 1:** Clicking Phase 5 links from `README.md` before fixing `P11-001` would 404 on Stellar Expert. **Mitigation:** Fix `P11-001` before recording/submitting, and click links from Dashboard `/proofs` (which reads live JSON).
- **Risk 2:** Stellar Testnet RPC latency during a live Q&A. **Mitigation:** Keep `docs/DEMO_CONTINGENCY.md` and `deployments/testnet/*.json` ready, clearly labeling pre-recorded evidence if used.
