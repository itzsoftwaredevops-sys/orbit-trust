# ORBIT TRUST — End-to-End Data Flow

## 1. Autonomous Escrow Settlement Flow

1. **Identity Registration:** Buyer owner and Provider owner each call `AgentRegistry.register_agent`, anchoring public-key commitments and metadata hashes on Stellar Testnet.
2. **Spending Policy Creation:** Buyer owner calls `PolicyManager.create_policy` defining allowed asset, max per-tx amount, max cumulative spend, allowed counterparties, and expiry.
3. **Agreement Creation:** Buyer agent discovers Provider service metadata and submits `TrustEscrow.create_agreement` with task hash, acceptance criteria hash, payment amount, and deadline.
4. **Policy Check & Escrow Funding:** Buyer owner/authorized signer funds escrow via `TrustEscrow.fund_escrow`. `PolicyManager` enforces spending limits and records cumulative spend; tokens transfer into `TrustEscrow` custody.
5. **Execution & Evidence Submission:** Provider calls `TrustEscrow.start_execution`, performs the deterministic task, stores output in `evidence-service`, computes the SHA-256 evidence commitment, signs an execution attestation, and calls `TrustEscrow.submit_evidence`.
6. **Verification & Approval:** Buyer verifies evidence and attestation (via `ProofVerifier` / off-chain verifier) and calls `TrustEscrow.approve_delivery`.
7. **Settlement & Reputation:** `TrustEscrow.release_payment` transfers escrowed funds to the Provider and records the settlement outcome in `ReputationRegistry`.
8. **Indexing & Observability:** `event-indexer` ingests confirmed Soroban contract events from Stellar Testnet RPC into PostgreSQL so `apps/api` and `apps/web` display real, verifiable ledger metrics and explorer links.

## 2. Direct Agentic Payment Flow (x402 / Stellar Adapter)

1. Agent requests a metered endpoint.
2. Service returns HTTP `402 Payment Required` with payment instructions (asset, amount, recipient, nonce/idempotency reference).
3. ORBIT TRUST verifies agent identity (`AgentRegistry`) and spending policy (`PolicyManager`).
4. `payment-gateway` prepares the Stellar payment transaction; the authorized wallet signs and submits it to Stellar Testnet.
5. Once ledger confirmation succeeds, a verifiable payment receipt with the real transaction hash is returned and recorded.
