# ORBIT TRUST — Implementation Status Matrix & Known Issues

_Last updated: Phase 14.6 Submission Readiness (2026-12-28) — Published Release Candidate `v1.0.0-rc.3` (`e59581889dddf90c589ab1e15d91fbdad47355bf`)_

## Implementation Status Matrix

| Phase | Component | Status | Notes |
| :--- | :--- | :--- | :--- |
| Phase 0 | Monorepo & Workspaces (npm + Cargo) | **Completed (Exit Gate Passed)** | Baseline commit `0b7f08178da548412a46c766df6292e473558d37` |
| Phase 0 | Architecture Docs, ADRs, CI, Env Template | **Completed (Exit Gate Passed)** | See [PHASE_0_CLOSURE_REPORT.md](PHASE_0_CLOSURE_REPORT.md) |
| Phase 1 | `AgentRegistry`, `PolicyManager`, `TrustEscrow` | **Completed (Exit Gate Passed)** | 28/28 Rust tests, `v0.1.0-rc.1`; see [PHASE_1_CLOSURE_REPORT.md](PHASE_1_CLOSURE_REPORT.md) |
| Phase 1 | `ReputationRegistry` | **Deferred (Scaffolded)** | Minimal `version()` scaffold only; scheduled for Phase 7 |
| Phase 2 | `@orbit-trust/stellar-client` & Testnet Deployment | **Completed (Exit Gate Passed)** | 3 core contracts live on Testnet, 23 confirmed txs, `v0.2.0-rc.1`; see [PHASE_2_CLOSURE_REPORT.md](PHASE_2_CLOSURE_REPORT.md) |
| Phase 3 | PostgreSQL Schema, REST v1 API, Event Indexer | **Completed (Exit Gate Passed)** | 13-entity schema, Fastify v1 + OpenAPI, 23/23 Phase 2 events indexed, `v0.3.0-rc.1`; see [PHASE_3_CLOSURE_REPORT.md](PHASE_3_CLOSURE_REPORT.md) |
| Phase 4 | Buyer (`ResearchBot`) & Provider (`DataAgent`) Runtime | **Completed (Exit Gate Passed)** | Live 11-tx 1 XLM Testnet settlement, Ed25519 evidence verification, 34 indexed events, `v0.4.0-rc.1`; see [PHASE_4_CLOSURE_REPORT.md](PHASE_4_CLOSURE_REPORT.md) |
| Phase 5 | `ProofVerifier`, ML-DSA-44 & Groth16 BN254 ZK | **Completed (Exit Gate Passed)** | Live Testnet `ProofVerifier` (`CCPZY...B2VV`), native on-chain Ed25519, ML-DSA-44 (FIPS 204), & Groth16 BN254 pairing check, `v0.5.0-rc.1`; see [PHASE_5_CLOSURE_REPORT.md](PHASE_5_CLOSURE_REPORT.md) |
| Phase 6 | Agentic Payments (x402 V2, Stellar, MPP) | **Completed (Exit Gate Passed)** | Official `@x402/stellar@2.34.0` live 0.5 XLM Testnet settlement (`238d97d6...`, Ledger `6279526`), immutable RPC-verified receipts, HTTP 409 replay protection, honest MPP adapter, `v0.6.0-rc.1`; see [PHASE_6_CLOSURE_REPORT.md](PHASE_6_CLOSURE_REPORT.md) |
| Phase 7 | `ReputationRegistry`, Verifiable History & Scoring | **Completed (Exit Gate Passed)** | All 5 Soroban contracts now LIVE on Testnet (`ReputationRegistry` `CBCQL...5ED5`), 9 events indexed with 0-duplicate replay, `reputation-score-v1` + Anti-Sybil, `v0.7.0-rc.1`; see [PHASE_7_CLOSURE_REPORT.md](PHASE_7_CLOSURE_REPORT.md) |
| Phase 8 | Next.js 15 Dashboard & `@orbit-trust/sdk` | **Completed (Exit Gate Passed)** | Patched Next.js `15.5.31` App Router Dashboard (13 routes), typed `@orbit-trust/sdk@0.8.0-rc.1` (12 modules, `npm pack --dry-run` verified), 3 runnable examples, full-stack integration verified, `v0.8.0-rc.1`; see [PHASE_8_CLOSURE_REPORT.md](PHASE_8_CLOSURE_REPORT.md) |
| Phase 9 | Independent Security Verification & Assurance | **Completed (Conditionally Passed — Verdict B)** | 5 findings remediated (`FIND-001`–`005`), 700-case property fuzzing, live 5-contract Testnet RPC reconciliation (0 discrepancies), 0-match secret scan, `v0.9.0-rc.1`; see [PHASE_9_CLOSURE_REPORT.md](PHASE_9_CLOSURE_REPORT.md) |
| Phase 10 | Hackathon Submission Package & Judge Readiness | **Completed (Verdict A — READY)** | Judge-facing `README.md`, 10 technical & demo docs, 6 `submission/` narrative docs, 38-file link audit (0 broken), 0-match secret scan, `v1.0.0-rc.1`; see [PHASE_10_CLOSURE_REPORT.md](PHASE_10_CLOSURE_REPORT.md) |
| Phases 11–12.4 | Evidence Audit, `P11-001` Fix & Public Polish | **Completed** | Corrected 3 ProofVerifier tx references to match canonical JSON, released `v1.0.0-rc.2`, updated GitHub metadata (`9a9c65c`) |
| Phases 14.1–14.4C | Public Judge Hosting (`orbit-trust.xyz`) | **Completed (Live)** | Isolated Neon Free snapshot (`orbit_judge_reader`, `2026-12-16`), Render Free API (`https://api.orbit-trust.xyz/ready`), Vercel Hobby dashboard (`https://orbit-trust.xyz`), Freighter & client-side Testnet Demo Wallet UX |
| Phases 14.5–14.5.6 | Live Chain Verifier, RC.3 Release & QA | **Completed (Published)** | Bounded exclusive-`endLedger` RPC verifier (`/api/verify-chain`), 6-condition RPC health checks, PR #1 merged (`e595818`), CI green, live Chromium QA verified, annotated tag & GitHub pre-release `v1.0.0-rc.3` published |
| Phase 14.6 | Final Submission Audit & Docs Polish | **In Progress (Local Branch)** | Documentation-only polish on `docs/phase-14-6-final-hackathon-submission` under strict feature freeze (`README.md`, `docs/`, `submission/`); awaiting owner push, video recording, and portal submission |

## Known Issues & Environment Register

| ID | Severity | Description | Mitigation / Next Action |
| :--- | :--- | :--- | :--- |
| ENV-001 | Medium | `docker` and `psql` are not installed on the local development machine. | Install Docker Desktop or local PostgreSQL 16 before starting Phase 3 (Backend & DB migrations). Does not block Phases 0, 1, or 2. |
| ENV-002 | Resolved | Installed `stellar` CLI was `28.1.0` (`stellar-xdr 28.0.0`) while `soroban-sdk 30.0.0` requires `stellar-cli 30.0.0+` (`stellar contract build`). | **Resolved 2026-12-16:** Upgraded local `stellar` CLI to official `30.0.1` (`stellar-xdr 30.0.0`), updated `package.json` (`build:contracts`) and `.github/workflows/ci.yml`, and verified all 5 `.wasm` artifacts compile cleanly. |
| ENV-003 | Resolved | Visual Studio 18 Community lacked MSVC C++ build tools (`link.exe`). | **Resolved 2026-12-16:** MSVC `14.52.37025` (`link.exe`, `cl.exe`) installed and verified; `cargo test`, `cargo clippy`, and `cargo fmt` now pass on `stable-x86_64-pc-windows-msvc`. |
| ENV-004 | Medium (Operational) | Local `C:` drive had `~0.54 GB` free space during Phase 0 (`cargo install` from source hit OS error 112). | Free several GB of disk space before Phase 1–8 (`target/` growth, Next.js `node_modules`, and PostgreSQL data). |

## Phase 14.1 · Judge deployment preparation

Prepared a Testnet-only dashboard and a restricted API for the proposed orbit-trust.xyz deployment. Historical data requires a reviewed local PostgreSQL export. The GitHub evidence baseline records 47 events and three confirmed reputation records. The public application, DNS and TLS still require independent verification. No contract changes are proposed.

## Phase 14.2.1 · Evidence separation and pre-deployment hardening

Hardened judge-mode startup (facilitator secret guard before Pool/Facilitator construction), replaced judge-mode `SELECT *` queries with explicit `JUDGE_PUBLIC_COLUMNS`, added sanitized `GET /api/v1/agent-runtime/demo-evidence`, added bounded safe GET-only cold-start retries with `ApiRecoveryNotice` and `—` fallbacks, and updated all 9 dashboard routes to distinguish verified historical Testnet evidence (`2026-12-16`), historical API development records, `AWAITING_SIGNATURE` intents, and live RPC health. Verified against the original snapshot schema (`f2b01ec7...`, unchanged) with `10/10` judge tests, `4/4` SDK tests, full-DB & isolated-schema injection audits, `smoke.mjs`, and live degraded/recovery testing. Interactive Chrome screenshots remain pending (Chrome remote debugging unavailable on host). Cloud provisioning, DNS, and public deployment remain pending approval.

## Phases 14.3–14.5.6 · Live public deployment and `v1.0.0-rc.3`

Provisioned the isolated Neon Free read-only snapshot (`orbit_judge_reader`), deployed the Fastify judge API to Render Free (`https://api.orbit-trust.xyz/ready`), and deployed the Next.js `15.5.31` dashboard to Vercel Hobby (`https://orbit-trust.xyz`, 11 public routes plus `/login` redirect in judge mode and `/api/verify-chain`). Hardened the live Stellar Testnet RPC verifier (`/api/verify-chain`) with strict 6-condition health validation and exclusive `endLedger` (`chunkEnd + 1`) pagination over bounded 10,000-ledger scans. Merged PR #1 at `e59581889dddf90c589ab1e15d91fbdad47355bf`, passed `46/46` judge/verifier tests (`10` judge-mode + `36` Phase 14.5), `4/4` SDK tests, GitHub Actions CI run `52302490524`, live Chromium QA (`1440x900`, `390x844`, `360x800`), and published the annotated GitHub pre-release `v1.0.0-rc.3`.

## Phase 15 · Dashboard redesign candidate

The public introduction explains how an agent purchase works. The seven-stage walkthrough starts with identity and links to the live verifier. The dashboard uses solid surfaces, persistent desktop labels and expandable development records. Existing wallet actions remain opt-in. This branch is for local review and does not change the RC.3 deployment or release tag. Local browser QA follow-up fixes prevent mid-character table wrapping on `/` and `/transactions`, stack the mobile agent lookup form with an explicit `aria-label` in `LiveReputationLookup`, and add `aria-expanded` to both mobile drawer triggers in `AppFrame`.

## Phase 15.2 · Final UX refinement, wallet state accuracy & RC.4 preparation (local-only)

Completed locally on `fix/phase-15-2-final-ux-refinement` (branched from `origin/main` `e8dc2d52dfc5ad27e5b7d20b10b8ae39f462135d`; NOT pushed, tagged, or deployed). Added shared `wallet-display.ts` state helpers eliminating the disconnected `Auto-Created` USDC trustline badge and zero-coalesced missing balances, wired async race-condition guards across `WalletContext`, added wallet-free `EvidenceJumpLink` shortcuts across 8 routes, aligned brand copy (`Give agents a budget. Keep control.`), tightened `320px` mobile header geometry, added skip navigation and `MobileDrawer` focus restoration on close (`10ab455`), and drafted `v1.0.0-rc.4` release notes under `docs/phase15/`. Verified with `next build`, `tsc --noEmit`, `86/86` judge tests, `4/4` SDK tests, `20/20` runnable `test:ts` tests (`2` DB-skipped), and `110` Chromium route/viewport checks. See [docs/phase15/PHASE_15_2_CLOSURE_REPORT.md](phase15/PHASE_15_2_CLOSURE_REPORT.md).

## Phase 15.3.1 · Transaction readiness & wallet integrity hardening (local-only)

Remediated independent review finding `15.3-01` locally on `fix/phase-15-2-final-ux-refinement` (starting from `8ea0411c60378f00f5210cd311a40b1add96298b`; NOT pushed or merged). Added exact BigInt decimal comparison (`compareSafeDecimals`), direction-aware `evaluateSwapReadiness`, and shared execution guard `runGuardedSwapPreparation` to `apps/dashboard/src/lib/wallet-display.ts`. Removed `!hasUsdcTrustline` in `LiveDefiWorkbench.tsx`, gated both the submit button and `handleSwap` with identical checks, added accessible blocked-state explanations with `Retry verification` buttons, and invalidated in-flight refresh guards on wrong-network detection in `WalletContext.tsx`. Unrelated XLM-only operations remain functional via `resolveWalletDisplayState().canTransact`. Verified with `tsc --noEmit`, `next build`, `104/104` judge tests (`86` untouched existing + `18` new `phase15-3-1.test.mjs`), `4/4` SDK tests, and lightweight Chromium `/defi` QA (`0` errors, `0` `/api/soroban/prepare` calls).
