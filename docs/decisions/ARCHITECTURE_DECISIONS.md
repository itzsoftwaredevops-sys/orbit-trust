# Architecture Decision Records (ADRs)

## ADR-001: Monorepo Structure (npm Workspaces + Cargo Workspace)
- **Date:** 2026-12-15
- **Status:** Accepted
- **Decision:** Use a single repository with npm workspaces (`apps/*`, `packages/*`, `services/*`) for TypeScript and a Cargo workspace (`contracts/*`) for Soroban Rust smart contracts, sharing TypeScript project references via root `tsconfig.json`.
- **Rationale:** Enables atomic cross-layer changes, consistent CI validation, and clean separation between on-chain contracts, shared SDK packages, and deployable services without introducing unnecessary build orchestration overhead.

## ADR-002: Soroban SDK 30.0.0 & `wasm32v1-none` Target
- **Date:** 2026-12-15
- **Status:** Accepted
- **Decision:** Pin `soroban-sdk = "30.0.0"` in the Cargo workspace and compile contracts for `wasm32v1-none` with `opt-level = "z"`, `overflow-checks = true`, `lto = true`, and `panic = "abort"`.
- **Rationale:** Verified live against `https://soroban-testnet.stellar.org` (`getNetwork` returned `protocolVersion: 30`) and crates.io (`soroban-sdk 30.0.0`). `wasm32v1-none` is installed on the local Rust `1.99.1` toolchain and matches modern Soroban Wasm compilation standards.

## ADR-003: Stellar TypeScript SDK Baseline (`@stellar/stellar-sdk` 17.4.0)
- **Date:** 2026-12-15
- **Status:** Accepted
- **Decision:** Target `@stellar/stellar-sdk` `17.4.0` (verified latest stable tag on npm) when implementing `packages/stellar-client` in Phase 2.
- **Rationale:** Ensures compatibility with Protocol 30 XDR and Soroban RPC transaction simulation/submission APIs.

## ADR-004: Local Database Environment Fallback
- **Date:** 2026-12-15
- **Status:** Accepted (Environment Observation)
- **Context:** Local workstation inspection during Phase 0 confirmed `docker` and `psql` are not currently installed on PATH.
- **Decision:** Provide a standard `docker-compose.yml` (PostgreSQL 16 + optional Redis profile) for reproducible environments, and note Docker Desktop or native PostgreSQL 16 as a prerequisite to be installed before Phase 3 database migrations.
- **Rationale:** Keeps Phase 0–2 completely unblocked (contracts + Testnet RPC need no local database) while keeping local infrastructure honest and reproducible.

## ADR-005: `stellar-cli 30.0.1` Mandatory for `soroban-sdk 30.0.0` WASM Builds
- **Date:** 2026-12-16
- **Status:** Accepted
- **Context:** During Phase 0 validation, `cargo build --workspace --target wasm32v1-none --release` failed because `soroban-sdk v30.0.0`'s build script enforces `STELLAR_CLI_VERSION >= 30.0.0` and requires invocation via `stellar contract build`.
- **Decision:** Standardize on `stellar-cli 30.0.1` (`stellar-xdr 30.0.0`) locally and in GitHub Actions CI, and use `stellar contract build` as the `build:contracts` workspace script.
- **Rationale:** Matches live Stellar Testnet Protocol 30 and ensures reproducible, officially supported Soroban Wasm builds without bypassing SDK guards.

## ADR-006: Phase 1 Contract Security Architecture (Error Ranges, CEI, Reservations, TTL)
- **Date:** 2026-12-16
- **Status:** Accepted
- **Decision:**
  1. Partition `#[contracterror]` numeric codes cleanly across contracts (`100..=199` AgentRegistry, `200..=299` PolicyManager, `300..=399` TrustEscrow).
  2. Enforce two-phase spending reservations (`authorize_spend` -> `record_spend` / `release_reservation`) with persistent `request_id` replay locks so concurrent or repeated requests cannot bypass cumulative quotas.
  3. Enforce Checks-Effects-Interactions (CEI) in `TrustEscrow` prior to every `soroban_sdk::token::Client::transfer`, with `Settled`, `Refunded`, and `Cancelled` as terminal states.
  4. Use typed `#[contractevent]` structs (SDK 30 standard) and bump instance/persistent TTLs to 518,400 ledgers (~30 days) on every state mutation.
- **Rationale:** Provides auditable, deterministic financial security on-chain while avoiding tight coupling to deferred Phase 5/7 contracts.

## ADR-007: Soroban No-Memo Rule & Wallet Signer Separation
- **Date:** 2026-12-16
- **Status:** Accepted
- **Context:** Live Testnet deployment against `@stellar/stellar-sdk@17.4.0` confirmed Soroban `InvokeHostFunction` transactions forbid classic Stellar memos.
- **Decision:** Omit classic memos from Soroban contract invocations in `OrbitStellarClient`, enforce Testnet-only passphrases/endpoints in `assertTestnetOnly()`, and separate browser wallet signing (`FreighterBrowserWalletAdapter`) from CLI/server Testnet signing (`KeypairTestnetSigner`).
- **Rationale:** Prevents runtime transaction build failures and enforces strict frontend/secret isolation.

## ADR-008: Phase 3 Database Stack (pg + Drizzle + Explicit SQL Migrations, No Redis)
- **Date:** 2026-12-16
- **Status:** Accepted
- **Decision:** Use `pg` + `drizzle-orm` with explicit checksum-verified SQL migrations (`infrastructure/database/migrations/0001_initial_schema.sql` + `.down.sql`), Fastify 5 + Zod + OpenAPI 3.0.3, and native `scrypt` password hashing. Omit Redis in Phase 3 since PostgreSQL cleanly handles sessions, idempotency keys, and indexer cursors. Locally validate against native PostgreSQL 19 (`.local-pgdata` on port `5433`) while maintaining `docker-compose.yml` (`postgres:16-alpine`) for Docker hosts.
- **Rationale:** Minimizes disk footprint and native binary friction while ensuring 100% SQL auditability and reproducible migrations.

## ADR-009: Native On-Chain Ed25519, ML-DSA-44 & Groth16 BN254 via Protocol 30 Host Functions
- **Date:** 2026-12-16
- **Status:** Accepted
- **Decision:** Implement `ProofVerifier` using Stellar Protocol 30's native `env.crypto().ed25519_verify`, `env.crypto().ml_dsa_44_verify` (NIST FIPS 204), and `env.crypto().bn254().{g1_msm, g1_add, pairing_check}` for Groth16 BN254 spending-limit proofs (`SpendingLimitCircuit`), keeping off-chain prover dependencies strictly in `[dev-dependencies]` so `proof_verifier.wasm` stays compact (`13,685 bytes`).
- **Rationale:** Achieves genuine on-chain cryptographic verification without trusted off-chain attestation intermediaries while maintaining honest disclosure of Groth16's trusted-setup model and Ed25519 account boundaries.

## ADR-010: Official `@x402/stellar@2.34.0` Self-Hosted Testnet Facilitator & Honest MPP Boundary
- **Date:** 2026-12-16
- **Status:** Accepted
- **Context:** Phase 6 requires real Stellar Testnet HTTP 402 agentic payments without paid third-party cloud infrastructure, plus clean MPP protocol interoperability without fabricating unsupported payment methods.
- **Decision:** Adopt official `@x402/core@2.34.0` and `@x402/stellar@2.34.0` inside `services/payment-gateway`, running a self-hosted Testnet facilitator (`OrbitStellarX402Facilitator`, `areFeesSponsored: true`) sponsored by the local Testnet deployer identity. Enforce `@orbit-trust/policy-engine` and Testnet-only asset allowlists before signing any Soroban SEP-41 authorization entry, protect against replay via deterministic SHA-256 payload hashing + PostgreSQL uniqueness (`0002_agentic_payments.sql`), and verify every settlement independently via Soroban RPC before issuing immutable receipts. Implement `MppProtocolAdapter` with authentic `WWW-Authenticate: Payment` / `Authorization: Payment` / `Payment-Receipt` semantics while explicitly reporting `stellarMethodSupported: false`.
- **Rationale:** Guarantees real, reproducible Stellar Testnet execution with zero third-party hosting cost, strict spending policy enforcement, and 100% honest protocol status disclosure.

## ADR-011: Two-Layer Reputation Architecture (On-Chain `ReputationRegistry` + Off-Chain `reputation-score-v1`)
- **Date:** 2026-12-16
- **Status:** Accepted
- **Context:** Phase 7 requires immutable, verifiable agent reputation history without unbounded on-chain storage loops or opaque black-box trust scores.
- **Decision:** Deploy `ReputationRegistry` (`CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5`, `21,186 B` optimized WASM) as the authoritative on-chain store for issuer-authorized, source-deduplicated, immutable reputation records with bounded pagination (`1..=50`) and linked superseding corrections. Keep derived scoring (`reputation-score-v1`, basis points `0..=10000`), sample-size confidence dampening, and Anti-Sybil pattern flags off-chain in `@orbit-trust/shared`, indexed via `StellarEventIndexer` into PostgreSQL (`0003_reputation_registry.sql`).
- **Rationale:** Preserves Soroban gas/storage predictability and immutable on-chain provenance while enabling transparent, versioned, explainable scoring and replay-safe indexing.

## ADR-012: Next.js 15 App Router Dashboard (`apps/dashboard`) & Split Browser/Server `@orbit-trust/sdk`
- **Date:** 2026-12-16
- **Status:** Accepted
- **Context:** Phase 8 delivers both a polished Next.js dashboard and a reusable public-quality TypeScript SDK while preserving zero secret leakage into browser bundles and zero duplicate business logic.
- **Decision:** Introduce `apps/dashboard` on patched `next@15.5.31` (resolving CVE-2025-66478) + `react@19.1.0` + `tailwindcss@4.1.8` using Server Components backed by `@orbit-trust/sdk/server` and `HttpOnly` cookie auth routes, while keeping `apps/web` intact for backward compatibility. Split `@orbit-trust/sdk` into `.`, `./browser`, `./server`, and `./types` exports backed by `@orbit-trust/api-client` with safe GET-only retries, `SettlementUnknownError` timeout handling, and automatic secret redaction.
- **Rationale:** Guarantees clean separation between browser-safe and server-only runtimes, eliminates known Next.js CVEs, and ensures the Dashboard and SDK read identical authoritative API and Testnet data.

## Phase 14.1 · Public judge access (proposed)

Serve the Next.js dashboard on Vercel and the Fastify API on Render with a separate Neon database limited to approved Testnet columns. Only network health and protocol data use the current Stellar RPC. An explicit allowlist blocks other routes, including the paid GET handler. The database role reads a fixed snapshot and holds no write privileges. Updates require a new review. The deployment must leave signing keys, operators, sessions, migrations and event ingestion off the public services.

## Phase 14.2.1 · Evidence separation, public projections and cold-start resilience

Keep the original verified 9-table snapshot unchanged (`f2b01ec7...`) without adding synthetic rows to PostgreSQL. Expose sanitized historical Phase 4 evidence via `GET /api/v1/agent-runtime/demo-evidence` (stripping `local://` URIs, metadata URIs, and raw envelopes) so the judge dashboard clearly separates verified historical Testnet activity (`2026-12-16`), historical API development records, pending `AWAITING_SIGNATURE` intents, and live Stellar Testnet RPC health. Enforce `JUDGE_PUBLIC_COLUMNS` on every judge-permitted SQL read (zero `SELECT *` in judge mode), reject any facilitator secret key (valid or malformed) before constructing `pg.Pool` or `OrbitStellarX402Facilitator`, and apply bounded safe GET-only cold-start retries with explicit `—` fallbacks and a manual `Retry now` UI (zero background keep-alive traffic, zero mutation retries).

## Phase 15 · Presentation and evidence hierarchy

Use a lightweight inline SVG for the conceptual payment diagram and shared Tailwind tokens for the workspace. Keep the landing page server-rendered. Keep step selection in the existing client component, preserve the two public deep links and direct the wallet tour to the header. Native disclosure controls separate development snapshots from indexed history without changing API queries. Collapsing a disclosure is a presentation choice, never a data-access control.

## Phase 15.2 · Centralized wallet display states & async invalidation

Isolate all wallet, balance, and trustline display formatting inside the zero-React module `apps/dashboard/src/lib/wallet-display.ts` (`resolveWalletDisplayState`, `getTrustlineDisclosure`, `formatStroopsToXlm` BigInt-safe, `createAsyncStateGuard`). Never infer active/auto-created trustlines when disconnected or unverified, never coalesce unavailable balances to `0`, and invalidate in-flight balance/trustline lookups on disconnect, account switch, and unmount. Provide native `<a>` hash shortcuts (`EvidenceJumpLink`) that transfer focus to `tabIndex={-1}` evidence anchors and restore focus to the `MobileDrawer` trigger on close without altering backend APIs, contracts, or verifier logic.

## Phase 15.3.1 · Direction-aware SDEX swap readiness separation

Keep `resolveWalletDisplayState().canTransact` scoped to XLM balance availability so unrelated non-USDC wallet operations are not blocked by USDC trustline lookup failures. Gate SDEX swaps separately via `evaluateSwapReadiness` and `runGuardedSwapPreparation` using exact BigInt scaled-decimal comparison (`compareSafeDecimals`), applying identical rules to the visible submit button and `handleSwap`. Never treat `unknown`, `error`, `loading`, or `idle` trustline status as confirmed missing; set `addTrustline: true` exclusively for `XLM_TO_USDC` when `trustlineStatus === 'missing'`. Require `trustlineStatus === 'active'` and a valid sufficient USDC balance for `USDC_TO_XLM` while preserving legitimate `0.00` balances. Invalidate the async refresh guard on wrong-network detection in `WalletContext.tsx`.

## Phase 15.3.3 · Single-snapshot quotation binding & BigInt floor-rounded slippage

Bind every SDEX swap quotation to exact `direction`, canonical 7-decimal `sourceAmount`, explicit `sourceAsset`/`destinationAsset`, `usdcIssuer`, validated path (`isValidSdexPath`, max 5 hops, strict 1–4/5–12 char codes and G-address issuers), monotonic `requestId`, and `30s` freshness TTL (`quotedAtMs`..`expiresAtMs`, `5s` max clock-skew guard). Perform synchronous derived invalidation inside `createDefiSwapController` whenever amount or direction changes so stale quotes are never eligible before `useEffect` runs; abort prior requests with `AbortController` and discard late/out-of-order responses. Enforce supported slippage tolerance strictly within `(0, 50]` (max 2 decimal places) via `parseSlippageBps`, compute `minReceived` with exact BigInt floor rounding `floor(destStroops * (10_000 - bps) / 10_000)` to 7 decimals so minimums are never overstated, and build preparation payloads strictly from one immutable `ValidatedSwapQuoteSnapshot` with synchronous duplicate-submission locking.
