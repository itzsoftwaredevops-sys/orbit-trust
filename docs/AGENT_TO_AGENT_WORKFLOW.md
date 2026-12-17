# ORBIT TRUST — Agent-to-Agent Workflow (`ResearchBot` ↔ `DataAgent`)

ORBIT TRUST coordinates two autonomous agents with strict separation of identity, authorization, execution, and settlement:

1. **Identity Registration (`AgentRegistry`):** `ResearchBot` (Buyer) and `DataAgent` (Provider) register distinct 32-byte agent IDs, owner addresses, and Ed25519 key commitments on Stellar Testnet.
2. **Spending Authorization (`PolicyManager`):** `ResearchBot`'s owner creates an on-chain spending policy (`2 XLM` max per tx, `5 XLM` cumulative cap, XLM SAC asset, `DataAgent` allowlisted). Pre-flight checks run in `@orbit-trust/policy-engine`, while `PolicyManager` enforces limits authoritatively on-chain.
3. **Agreement & Escrow Custody (`TrustEscrow`):** `ResearchBot` creates a `1.0 XLM` agreement and transfers funds into `TrustEscrow`. Neither party can arbitrarily withdraw locked escrow funds.
4. **Deterministic Execution & Signed Evidence:** `DataAgent` produces a deterministic synthetic research dataset (`dataSourceType: "SYNTHETIC_TEST_DATA"`), canonicalizes it (`canonicalizeJson`), computes its SHA-256 commitment, signs it with Ed25519, and submits the commitment on-chain.
5. **Independent Verification & Conditional Settlement:** `ResearchBot` resolves `DataAgent`'s trusted key from registration state (never trusting a self-declared payload key), verifies the signature and commitment, calls `approve_delivery`, and triggers `release_payment`.
6. **x402 V2 Paid HTTP Settlement (`@x402/stellar@2.34.0`):** For pay-per-request HTTP resources (`GET /api/v1/paid/research-package/:topic`), `DataAgent` returns HTTP `402` with `PAYMENT-REQUIRED`; `ResearchBot` evaluates policy, signs a Soroban SEP-41 auth entry, retries with `PAYMENT-SIGNATURE`, receives `200 OK` + `PAYMENT-RESPONSE` + an immutable RPC-verified receipt, and replays are blocked with HTTP `409`.
7. **Reputation & Indexing:** `ReputationRegistry` records verified outcomes; `StellarEventIndexer` indexes all 5 contracts into PostgreSQL with zero duplicates on replay.
