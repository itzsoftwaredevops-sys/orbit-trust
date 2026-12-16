# ORBIT TRUST — Smart Contract Specification (Phase 1)

This document specifies the authoritative on-chain interfaces, error codes, state machines, storage keys, TTL policies, and event schemas implemented in Phase 1 (`soroban-sdk 30.0.0`, `stellar-cli 30.0.1`, `wasm32v1-none`).

---

## 1. Error Code Registry

| Contract | Range | Codes |
| :--- | :--- | :--- |
| `AgentRegistry` | `100..=199` | `100` AlreadyInitialized, `101` NotInitialized, `102` Unauthorized, `103` AgentAlreadyExists, `104` AgentNotFound, `105` AgentRevoked, `106` AgentNotActive, `107` AgentNotSuspended, `108` InvalidInput, `109` InvalidKeyCommitment, `110` MetadataUriTooLong, `111` ArithmeticOverflow |
| `PolicyManager` | `200..=299` | `200` AlreadyInitialized, `201` NotInitialized, `202` Unauthorized, `203` PolicyAlreadyExists, `204` PolicyNotFound, `205` PolicyRevoked, `206` PolicyInactive, `207` PolicyNotYetActive, `208` PolicyExpired, `209` AssetNotAllowed, `210` CounterpartyNotAllowed, `211` ExceedsPerTxLimit, `212` ExceedsCumulativeLimit, `213` InvalidAmount, `214` InvalidLimits, `215` InvalidExpiry, `216` ReplayDetected, `217` ReservationNotFound, `218` ReservationAlreadyFinalized, `219` ArithmeticOverflow, `220` InvalidInput, `221` TooManyCounterparties |
| `TrustEscrow` | `300..=399` | `300` AlreadyInitialized, `301` NotInitialized, `302` Unauthorized, `303` AgreementAlreadyExists, `304` AgreementNotFound, `305` InvalidStateTransition, `306` InvalidAmount, `307` InvalidParticipants, `308` InvalidDeadline, `309` AgreementExpired, `310` AgreementNotExpired, `311` AlreadyFunded, `312` AlreadySettled, `313` AlreadyRefunded, `314` EvidenceAlreadySubmitted, `315` SelfApprovalForbidden, `316` InvalidPayoutSplit, `317` InvalidInput, `318` ArithmeticOverflow |

---

## 2. Storage & TTL Policy

All three Phase 1 contracts share uniform Soroban storage TTL management:
- **Instance Storage** (`Admin`, `AuthorizedSpender`, `ProofVerifier`, counters): extended to `518_400` ledgers (~30 days at ~5s/ledger) whenever remaining TTL drops below `17_280` ledgers (~1 day).
- **Persistent Storage** (`Agent(BytesN<32>)`, `Policy(BytesN<32>)`, `Reservation(BytesN<32>)`, `Agreement(BytesN<32>)`): extended to `518_400` ledgers whenever written/updated.
- **Archival Assumption:** Off-chain indexers and clients must monitor ledger TTLs for long-lived records and invoke archival restoration (`RestoreFootprint`) if a record expires beyond 30 days of inactivity.

---

## 3. Contract Interfaces

### 3.1 `AgentRegistry` (`contracts/agent_registry`) — Implemented & Tested
- `version() -> u32`
- `initialize(admin: Address)`
- `get_admin() -> Address` / `get_agent_count() -> u64`
- `register_agent(agent_id, owner, key_commitment, metadata_uri, metadata_hash) -> AgentRecord`
- `update_agent(agent_id, metadata_uri, metadata_hash) -> AgentRecord`
- `transfer_ownership(agent_id, new_owner) -> AgentRecord`
- `suspend_agent(agent_id, caller) -> AgentRecord`
- `reactivate_agent(agent_id, caller) -> AgentRecord`
- `revoke_agent(agent_id, caller) -> AgentRecord` *(permanent, irreversible)*
- `rotate_agent_key(agent_id, new_key_commitment) -> AgentRecord`
- `get_agent(agent_id) -> AgentRecord`
- `verify_agent(agent_id, expected_owner, expected_key_commitment) -> bool`
- `is_agent_active(agent_id) -> bool`
- **Events:** `AgentRegistered`, `AgentUpdated`, `OwnershipTransferred`, `AgentSuspended`, `AgentReactivated`, `AgentRevoked`, `AgentKeyRotated`.

### 3.2 `PolicyManager` (`contracts/policy_manager`) — Implemented & Tested
- `version() -> u32`
- `initialize(admin: Address)` / `set_authorized_spender(spender: Address, allowed: bool)`
- `create_policy(policy_id, agent_id, owner, allowed_asset, max_per_tx, max_cumulative, allowed_counterparties, valid_from, expires_at) -> SpendingPolicy`
- `update_policy(policy_id, max_per_tx, max_cumulative, allowed_counterparties, expires_at) -> SpendingPolicy`
- `pause_policy(policy_id, caller)` / `activate_policy(policy_id, caller)` / `revoke_policy(policy_id, caller)`
- `check_policy(policy_id, asset, counterparty, amount) -> bool`
- `authorize_spend(policy_id, request_id, caller, asset, counterparty, amount) -> SpendReservation` *(atomic reservation + replay protection)*
- `record_spend(request_id, caller) -> SpendingPolicy` *(moves reserved -> spent)*
- `release_reservation(request_id, caller) -> SpendingPolicy` *(frees reserved quota after failed/cancelled op; preserves replay lock on `request_id`)*
- `get_policy(policy_id)` / `get_reservation(request_id)`
- **Events:** `PolicyCreated`, `PolicyUpdated`, `PolicyPaused`, `PolicyActivated`, `PolicyRevoked`, `SpendAuthorized`, `SpendRecorded`, `ReservationReleased`.

### 3.3 `TrustEscrow` (`contracts/trust_escrow`) — Implemented & Tested

#### Formal State Transition Table

| From | Method | Authorized Caller | Guard | To | Token Flow |
| :--- | :--- | :--- | :--- | :--- | :--- |
| _(none)_ | `create_agreement` | `buyer_owner` | Unique ID, distinct participants, `amount > 0`, `deadline > now` | `Created` | None |
| `Created` | `cancel_agreement` | `buyer_owner` | Unfunded | `Cancelled` | None |
| `Created` | `fund_escrow` | `buyer_owner` | `now < deadline` | `Funded` | `buyer_owner -> escrow` |
| `Funded` | `start_execution` | `provider_owner` | `now < deadline` | `InProgress` | None |
| `Funded \| InProgress` | `request_refund` | `buyer_owner` | `now >= deadline` | `Refunded` | `escrow -> buyer_owner` |
| `InProgress` | `submit_evidence` | `provider_owner` | `now < deadline`, non-zero hash, once only | `EvidenceSubmitted` | None |
| `EvidenceSubmitted` | `mark_evidence_verified` | Configured `ProofVerifier` | Optional Phase 5 hook | `EvidenceSubmitted` | None |
| `EvidenceSubmitted` | `approve_delivery` | `buyer_owner` | Rejects `provider_owner` (`SelfApprovalForbidden`) | `Approved` | None |
| `Approved` | `release_payment` | `buyer_owner \| provider_owner` | `released == 0 && refunded == 0` (CEI) | `Settled` | `escrow -> provider_owner` |
| `Funded \| InProgress \| EvidenceSubmitted` | `raise_dispute` | `buyer_owner \| provider_owner` | Non-zero `reason_hash` | `Disputed` | Locked in escrow |
| `Disputed` | `resolve_dispute` | `arbitrator` | `buyer_payout >= 0`, `provider_payout >= 0`, sum `== funded_amount` (CEI) | `Settled` or `Refunded` | Split transfer from escrow |

- **Terminal States (zero outgoing transitions):** `Settled`, `Refunded`, `Cancelled`.
- **Events:** `AgreementCreated`, `EscrowFunded`, `ExecutionStarted`, `EvidenceSubmitted`, `EvidenceVerified`, `DeliveryApproved`, `PaymentReleased`, `EscrowRefunded`, `AgreementCancelled`, `DisputeRaised`, `DisputeResolved`.

### 3.4 Deferred Scaffolds (Honest Status)
- `ProofVerifier` (`contracts/proof_verifier`): **Scaffold only (`version() == 1`)**. Signature, ML-DSA, and ZK verification are deferred to **Phase 5**. `TrustEscrow` exposes `set_proof_verifier` and `mark_evidence_verified` as clean integration hooks without coupling or faking verification.
- `ReputationRegistry` (`contracts/reputation_registry`): **Scaffold only (`version() == 1`)**. Authorized settlement/dispute/refund reputation writes are deferred to **Phase 7**.
