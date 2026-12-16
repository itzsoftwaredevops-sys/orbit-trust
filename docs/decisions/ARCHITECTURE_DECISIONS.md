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
