# ORBIT TRUST — Smart Contract Architecture

All five contracts live in the root Cargo workspace (`contracts/*`), target `wasm32v1-none`, and use `soroban-sdk = "30.0.0"` aligned with Stellar Testnet Protocol 30.

## Contract Modules

### 1. `AgentRegistry` (`contracts/agent_registry`)
- **Responsibility:** Verifiable agent identity, ownership, key commitment, metadata hash anchoring, suspension, and revocation.
- **Core Operations:** `register_agent`, `update_agent`, `transfer_ownership`, `suspend_agent`, `revoke_agent`, `rotate_agent_key`, `get_agent`, `verify_agent`.
- **Invariants:** Unique agent IDs, strict owner `require_auth()`, explicit status transitions, persistent storage TTL extension on writes.

### 2. `PolicyManager` (`contracts/policy_manager`)
- **Responsibility:** Delegated spending authorization with per-transaction caps, cumulative caps, allowed asset, allowed counterparties, expiry ledger/timestamp, and revocation.
- **Core Operations:** `create_policy`, `update_policy`, `revoke_policy`, `authorize_spend`, `check_policy`, `get_policy`, `record_spend`.
- **Invariants:** Checked `i128` arithmetic, atomic cumulative spend accounting, expired/revoked policies always deny authorization.

### 3. `TrustEscrow` (`contracts/trust_escrow`)
- **Responsibility:** Conditional agent-to-agent payment custody and deterministic agreement lifecycle.
- **Core Operations:** `create_agreement`, `fund_escrow`, `start_execution`, `submit_evidence`, `approve_delivery`, `release_payment`, `request_refund`, `raise_dispute`, `resolve_dispute`, `get_agreement`.
- **State Machine:**
  `CREATED -> FUNDED -> IN_PROGRESS -> EVIDENCE_SUBMITTED -> APPROVED -> SETTLED`
  with deterministic branches to `CANCELLED`, `DISPUTED`, and `REFUNDED`.
- **Invariants:** Escrow contract holds Stellar token balance via `soroban_sdk::token::Client`, provider cannot self-approve, no double settlement, explicit arbitrator authority for disputes.

### 4. `ProofVerifier` (`contracts/proof_verifier`)
- **Responsibility:** On-chain cryptographic verification for registered agent signatures (Ed25519 via Stellar host functions), execution attestations, ML-DSA compatibility where supported by Protocol 30 host functions, and real ZK proof verification.
- **Honesty Boundary:** Unsupported or experimental cryptographic primitives are isolated behind explicit interfaces and documented honestly.

### 5. `ReputationRegistry` (`contracts/reputation_registry`)
- **Responsibility:** Immutable, authorized performance history tied to settled agreements, dispute outcomes, and refunds.
- **Core Operations:** `record_completion`, `record_dispute_outcome`, `record_refund`, `get_agent_reputation`, `get_agent_history`.
- **Invariants:** Only authorized protocol contracts (e.g., `TrustEscrow`) may record outcomes; arbitrary callers cannot forge reputation entries.
