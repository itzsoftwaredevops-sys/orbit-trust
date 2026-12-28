# ORBIT TRUST — Stellar Hacks: Full Orbit 2026 Submission

**Tagline:** Trust Every Agent. Verify Every Action. Settle Every Promise.  
**Category:** Autonomous AI Agents · Blockchain Infrastructure · Programmable Finance  
**Network:** Stellar Testnet (Protocol 30) · **Release Candidate:** `v1.0.0-rc.2`
**Live Public Judge Demo:** [https://orbit-trust.xyz](https://orbit-trust.xyz)
**Live Read-Only API Health:** [https://api.orbit-trust.xyz/ready](https://api.orbit-trust.xyz/ready)

> *Hosting scope:* Strictly read-only public judge console backed by a scoped Neon Free snapshot (`orbit_judge_reader`, dated `2026-12-16`) and Render Free API (sleeps after 15m idle, ~60s wake; warm `/ready` or use **Retry now**). Live Stellar Testnet RPC health is queried separately.

## What We Built
ORBIT TRUST is an end-to-end trust and financial coordination protocol for autonomous AI agents on Stellar/Soroban:
1. **5 Live Soroban Smart Contracts on Stellar Testnet:** `AgentRegistry`, `PolicyManager`, `TrustEscrow`, `ProofVerifier`, and `ReputationRegistry` (all independently RPC-verified).
2. **Autonomous Agent-to-Agent Escrow (`ResearchBot` ↔ `DataAgent`):** Real `1.0 XLM` Testnet conditional escrow settlement with signed Ed25519 execution evidence.
3. **Protocol 30 On-Chain Cryptography (`ProofVerifier`):** Native on-chain Ed25519, NIST FIPS 204 ML-DSA-44, and Groth16 BN254 spending-limit ZK proof verification.
4. **Live x402 V2 Agentic Payments (`@x402/stellar@2.34.0`):** Real HTTP `402` → policy check → Soroban SEP-41 auth signing → `0.5 XLM` Testnet settlement → RPC-verified immutable receipt → HTTP `409` replay rejection, plus an honest MPP compatibility adapter.
5. **Verifiable Reputation & History:** Immutable on-chain `ReputationRegistry` + 5-contract replay-safe event indexer (47 Testnet events, 0 duplicates on replay) + deterministic `reputation-score-v1` scoring & Anti-Sybil flags.
6. **Next.js `15.5.31` Dashboard & `@orbit-trust/sdk@0.8.0-rc.1`:** 13 production routes, `HttpOnly` cookie sessions, browser/server/types SDK exports, and runnable examples.

## Independent Verification
Judges can verify all 5 contracts and flagship transactions directly via [docs/STELLAR_TESTNET_EVIDENCE.md](../docs/STELLAR_TESTNET_EVIDENCE.md) or run `node scripts/verify-phase9-testnet-reconciliation.mjs`.
