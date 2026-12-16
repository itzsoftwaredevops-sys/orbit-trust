# ORBIT TRUST — Phase 9 Asset Inventory, Attack Surface & SBOM Summary

## 1. Critical Assets
- **On-Chain Contracts (Stellar Testnet Protocol 30):**
  - `AgentRegistry`: `CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP`
  - `PolicyManager`: `CBC2XWMXXM4SGH35NDUAM6DO2NEB6KJPSYWJF3HZVINHHXHWWBSMJYR7`
  - `TrustEscrow`: `CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX`
  - `ProofVerifier`: `CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV`
  - `ReputationRegistry`: `CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5`
- **Off-Chain Data & Credentials:** PostgreSQL 19 tables (`users`, `sessions`, `agents`, `policies`, `agreements`, `escrows`, `payment_intents`, `payment_receipts`, `reputation_records`, `contract_events`, `audit_events`), local Stellar CLI Testnet identities (outside Git).

## 2. Primary Software Bill of Materials (SBOM Summary)
> Note: CycloneDX/SPDX CLI generators and `cargo-audit` are not installed on this workstation; this inventory is derived directly from `Cargo.lock` and `package-lock.json`.

- **Rust / Soroban:** `soroban-sdk 30.0.0`, `stellar-cli 30.0.1` (`stellar-xdr 30.0.0`), `rustc 1.99.1` (`wasm32v1-none`), `ark-bn254` / `ark-groth16` (dev-dependencies only for prover test vectors).
- **TypeScript Runtime:** `node 24.19.0`, `@stellar/stellar-sdk 17.4.0`, `@x402/core 2.34.0`, `@x402/stellar 2.34.0`, `fastify 5.2.1`, `@fastify/swagger-ui 6.1.5`, `pg 8.14.1`, `zod 3.24.2`, `next 15.5.31`, `react 19.1.0`, `tailwindcss 4.1.8`, `lucide-react 0.511.0`.
