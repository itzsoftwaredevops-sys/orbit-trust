# AGENTS.md — ORBIT TRUST Engineering Rules

This repository is engineered under strict phased execution and verification discipline for **Stellar Hacks: Full Orbit 2026**.

## Core Principles

1. **Real Stellar Execution Only:** Never fabricate transaction hashes, contract IDs, or simulated settlement states.
2. **On-Chain Financial Authority:** Ownership, authorization, spending limits, escrow custody, state transitions, refunds, disputes, and replay protection MUST be enforced by Soroban smart contracts—never solely by backend APIs.
3. **Cryptographic Honesty:** Never represent hashes as ZK proofs or Ed25519 as post-quantum cryptography. Document algorithms, test vectors, and experimental boundaries honestly.
4. **Phased Delivery:** Complete one phase at a time and pass its exit gate before starting the next.
5. **No Secrets in Git:** Never hardcode private keys, Stellar secret seeds (`S...`), or production credentials.

## Monorepo Conventions

- **TypeScript (`apps/*`, `packages/*`, `services/*`):** Strict mode (`strict: true`), ESM (`"type": "module"`), NodeNext resolution, project references via root `tsconfig.json`.
- **Rust (`contracts/*`):** `#![no_std]` Soroban contracts compiled to `wasm32v1-none`, overflow checks enabled in release profile, `cargo test` and `cargo clippy -- -D warnings` must pass.
- **Documentation:** Keep `docs/IMPLEMENTATION_STATUS.md` and `docs/decisions/ARCHITECTURE_DECISIONS.md` synchronized with every phase.

## Standard Commands

- `npm run typecheck` — TypeScript project reference typecheck
- `npm run build` — Build all TS workspaces and Soroban Wasm artifacts
- `npm test` — Run TS and Rust workspace test suites
- `npm run lint:contracts` — Run `cargo clippy` with `-D warnings`
- `npm run check:testnet` — Verify live Stellar Testnet RPC health and protocol version
