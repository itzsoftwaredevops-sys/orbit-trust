# ORBIT TRUST — System Architecture

## 1. Two-Layer Authority Model

ORBIT TRUST strictly separates **on-chain authoritative enforcement** from **off-chain coordination and indexing**:

1. **Stellar Testnet / Soroban Contracts (Authoritative):**
   - `AgentRegistry` (`CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP`): Agent identity registration, ownership transfer, key rotation, suspension, and permanent revocation.
   - `PolicyManager` (`CBC2XWMXXM4SGH35NDUAM6DO2NEB6KJPSYWJF3HZVINHHXHWWBSMJYR7`): Delegated spending authorization, per-tx caps, cumulative spending quotas, asset & counterparty allowlists, reservations, and expiry/revocation.
   - `TrustEscrow` (`CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX`): Multi-stage conditional escrow custody (`CREATED → FUNDED → IN_PROGRESS → EVIDENCE_SUBMITTED → APPROVED → SETTLED`, plus `DISPUTED`, `REFUNDED`, `CANCELLED`).
   - `ProofVerifier` (`CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV`): Native Protocol 30 on-chain verification for Ed25519, NIST FIPS 204 ML-DSA-44, and Groth16 BN254 spending-limit proofs.
   - `ReputationRegistry` (`CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5`): Issuer-authorized, source-deduplicated, immutable reputation records with linked superseding and bounded pagination (`1..=50`).
2. **Off-Chain Platform (Non-Authoritative Read-Model & Coordination):**
   - `apps/api`: Fastify 5 REST v1 API, `scrypt` + session authentication, OpenAPI 3.0.3, BOLA ownership checks, idempotency keys, and DataAgent x402 V2 paid HTTP resource server.
   - `PostgreSQL`: Query/indexing read-model (`0001`–`0003` reversible SQL migrations), immutable RPC-verified `payment_receipts`, and `audit_events`. **PostgreSQL is never the financial authority.**
   - `services/event-indexer`: Replay-safe 5-contract Soroban RPC event indexer (`47` live Testnet events indexed, `0` duplicates on replay).
   - `services/payment-gateway`: Official `@x402/core@2.34.0` + `@x402/stellar@2.34.0` client & self-hosted Testnet facilitator + honest `MppProtocolAdapter`.
   - `packages/sdk` & `packages/api-client`: Typed browser/server TypeScript SDK (`@orbit-trust/sdk@0.8.0-rc.1`).
   - `apps/dashboard`: Patched Next.js `15.5.31` App Router Dashboard (Vercel Hobby at `https://orbit-trust.xyz`) with **11 public routes** (`/`, `/agents`, `/policies`, `/agreements`, `/payments`, `/proofs`, `/reputation`, `/defi`, `/transactions`, `/developers`, `/settings`), `/login` (redirects to `/` in judge mode; 12 App Router pages total), `/api/verify-chain` live Stellar Testnet RPC verifier, and optional client-signed Freighter / Testnet Demo Wallet workflows.
   - **Hosted Judge Topology (`v1.0.0-rc.3`):** Public dashboard (`https://orbit-trust.xyz`) queries the read-only Fastify judge API on Render Free (`https://api.orbit-trust.xyz/api/v1`, backed by isolated Neon PostgreSQL snapshot `orbit_judge_reader` dated `2026-12-16`; auth/paid/mutating routes return `404 JUDGE_READ_ONLY`), queries live Stellar Testnet RPC directly via `/api/verify-chain`, and keeps all optional wallet signing strictly client-side.

## 2. End-to-End Sequence

```mermaid
sequenceDiagram
  participant Buyer as ResearchBot (Buyer)
  participant API as Fastify API / x402 Server
  participant Chain as Stellar Testnet (Soroban P30)
  participant Idx as Event Indexer + PostgreSQL

  Buyer->>Chain: Register Identity & Spending Policy (AgentRegistry, PolicyManager)
  Buyer->>Chain: Create & Fund Conditional Escrow (TrustEscrow)
  Note over Chain: DataAgent executes task & submits signed Ed25519 evidence
  Buyer->>Chain: Approve Delivery & Release Payment (TrustEscrow)
  Buyer->>API: GET /api/v1/paid/research-package/:topic
  API-->>Buyer: 402 Payment Required (PAYMENT-REQUIRED)
  Buyer->>API: Retry with signed Soroban auth (PAYMENT-SIGNATURE)
  API->>Chain: Settle via @x402/stellar Facilitator & Verify via RPC
  API-->>Buyer: 200 OK (PAYMENT-RESPONSE + Immutable Receipt)
  Chain->>Idx: Contract Events Indexed (0 Duplicates on Replay)
```
