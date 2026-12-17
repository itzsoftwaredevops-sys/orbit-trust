# ORBIT TRUST — Judge Demo Script (2–3 Minutes)

**Target Duration:** 2 min 45 sec  
**Live Stack:** Next.js 15 Dashboard (`http://127.0.0.1:3000`), Fastify API (`http://127.0.0.1:4000`), Stellar Testnet (Protocol 30)

1. **Opening (0:00–0:20) — Overview (`/`):**  
   "Autonomous AI agents shouldn't hold unrestricted private keys. ORBIT TRUST gives agents on-chain identity, enforceable spending limits, conditional escrow, x402 payments, cryptographic proof verification, and verifiable reputation on Stellar Testnet. Here on the Overview, all 5 Soroban contracts are live on Protocol 30 with 47 indexed Testnet events."
2. **Identity & Authorization (0:20–0:50) — `/agents` & `/policies`:**  
   "On `/agents`, `ResearchBot` (Buyer) and `DataAgent` (Provider) have distinct `AgentRegistry` identities and key commitments. On `/policies`, `PolicyManager` enforces per-transaction caps, cumulative budgets, and allowed counterparties on-chain—our backend API is strictly an index."
3. **Escrow & Signed Execution Evidence (0:50–1:25) — `/agreements` & `/proofs`:**  
   "On `/agreements`, `TrustEscrow` custodies `1.0 XLM` across `CREATED → FUNDED → IN_PROGRESS → EVIDENCE_SUBMITTED → APPROVED → SETTLED`, settled at Testnet Ledger `6278648`. On `/proofs`, `ProofVerifier` verifies Ed25519, NIST FIPS 204 ML-DSA-44, and a Groth16 BN254 spending-limit ZK proof natively on-chain via Protocol 30 host functions."
4. **x402 V2 Agentic Payments (1:25–1:55) — `/payments`:**  
   "For pay-per-request HTTP APIs, `ResearchBot` hits `DataAgent`, receives HTTP `402 Payment Required`, validates policy, signs a Soroban SEP-41 auth entry via official `@x402/stellar@2.34.0`, and settles `0.5 XLM` at Ledger `6279526` (`rcpt_32c8d186...`). Replaying the exact same `PAYMENT-SIGNATURE` is rejected with HTTP `409`."
5. **Reputation & Verifiable History (1:55–2:25) — `/reputation` & `/transactions`:**  
   "On `/reputation`, `ReputationRegistry` anchors immutable completion, settlement, and dispute records on-chain. Our transparent `reputation-score-v1` engine scores `DataAgent` at `79.33%` (`MODERATE_CONFIDENCE`, explicitly labeled `authoritative: false`) with Anti-Sybil pattern flags. Every hash on `/transactions` links directly to Stellar Expert Testnet."
6. **SDK & Closing (2:25–2:45) — `/developers`:**  
   "Developers integrate the entire stack in minutes via `@orbit-trust/sdk` (browser/server/types exports). ORBIT TRUST: Trust Every Agent. Verify Every Action. Settle Every Promise."
