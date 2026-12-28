# ORBIT TRUST — Project Summary

**Tagline:** Trust Every Agent. Verify Every Action. Settle Every Promise.
**Release:** [`v1.0.0-rc.3`](https://github.com/itzsoftwaredevops-sys/orbit-trust/releases/tag/v1.0.0-rc.3) (`e59581889dddf90c589ab1e15d91fbdad47355bf`) · **Live Demo:** [https://orbit-trust.xyz](https://orbit-trust.xyz)

**Problem:** Autonomous AI agents cannot safely transact with money when identity, spending limits, delivery evidence, and settlement rely on unrestricted private keys or opaque centralized databases.

**Solution:** ORBIT TRUST enforces agent identity (`AgentRegistry`), delegated spending caps (`PolicyManager`), conditional escrow custody (`TrustEscrow`), native cryptographic proof verification (`ProofVerifier`), and immutable reputation facts (`ReputationRegistry`) directly in five `#![no_std]` Soroban smart contracts on Stellar Testnet (`Protocol 30`). Off-chain, it pairs official `@x402/stellar@2.34.0` HTTP `402` payments, a replay-safe PostgreSQL event indexer, a typed `@orbit-trust/sdk@0.8.0-rc.1` workspace package, a live RPC chain verifier (`/api/verify-chain`), and a Next.js `15.5.31` dashboard supporting wallet-free exploration plus optional client-signed Freighter and Testnet Demo Wallet workflows.

**Why Stellar & Soroban:** Deterministic ~5-second finality and low fees support autonomous micro-settlements (`0.5 XLM` HTTP `402` calls and `1.0 XLM` escrows), SEP-41 asset contracts simplify custody, Protocol 30 provides native `ed25519_verify`, `ml_dsa_44_verify`, and `bn254().pairing_check` host functions, and `@x402/stellar` provides standard agentic payment rails.

**Scope & Honesty:** All deployments and wallets are strictly **Stellar Testnet**. Historical `2026-12-16` flagship milestones (`47` events, `1.5 XLM` total settlement, `3` reputation records) are preserved in `deployments/testnet/`, while live RPC verification runs independently at [https://orbit-trust.xyz/#live-verifier](https://orbit-trust.xyz/#live-verifier). Internal Phase 9 security verification (`B — CONDITIONALLY PASSED`) is not a third-party external audit.
