# ORBIT TRUST — System Architecture

## 1. High-Level Overview

ORBIT TRUST separates **on-chain financial authority** from **off-chain orchestration, indexing, and user experience**.

```
+-------------------------------------------------------------------+
|                        Applications Layer                         |
|  apps/web (Next.js Dashboard)   apps/agent-runtime & demo-agents  |
+------------------------------+------------------------------------+
                               |
                               v
+-------------------------------------------------------------------+
|                     Backend & Services Layer                      |
|  apps/api (REST v1, Auth, Idempotency, OpenAPI, PostgreSQL)       |
|  services/event-indexer  | services/evidence-service              |
|  services/proof-service  | services/payment-gateway (x402 / MPP)  |
+------------------------------+------------------------------------+
                               |
                               v
+-------------------------------------------------------------------+
|                     Shared TypeScript Packages                    |
|  packages/sdk | stellar-client | crypto | policy-engine | shared  |
+------------------------------+------------------------------------+
                               |
                               v  (Soroban RPC: simulate -> sign -> submit -> confirm)
+-------------------------------------------------------------------+
|                Stellar Testnet / Soroban Contracts                |
|  AgentRegistry | PolicyManager | TrustEscrow                      |
|  ProofVerifier | ReputationRegistry                               |
+-------------------------------------------------------------------+
```

## 2. Trust Boundary & Security Model

- **On-Chain (Authoritative):** Stellar Soroban smart contracts are the single source of truth for agent ownership, status, spending limits, escrow fund custody, agreement state transitions, dispute resolution authority, and authorized reputation writes.
- **Off-Chain (Untrusted Coordinator):** The backend API, indexer, evidence store, and agent runtimes prepare unsigned transactions, store evidence blobs off-chain (anchoring SHA-256 commitments on-chain), verify signatures/proofs before submission, and index confirmed contract events into PostgreSQL for fast querying.
- **No Custody Bypass:** Off-chain services never bypass contract `require_auth()` checks or invent confirmed settlement states before ledger finality.

## 3. Infrastructure Strategy

- **Local Development:** Docker Compose (`postgres:16-alpine`, optional `redis:7-alpine` profile), local filesystem evidence storage behind a pluggable storage interface, and Stellar Testnet RPC (`https://soroban-testnet.stellar.org`).
- **Zero Paid Dependencies:** Core demo workflows use deterministic agent tasks and Stellar Testnet Friendbot funding without requiring paid cloud or LLM APIs.
