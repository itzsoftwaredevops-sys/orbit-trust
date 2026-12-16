# ORBIT TRUST — Threat Model & Phase 1 Security Controls

## 1. Security Model & Trust Boundaries

- **Trusted On-Chain Enforcement:** `AgentRegistry`, `PolicyManager`, and `TrustEscrow` enforce authorization (`require_auth()`), spending limits, token custody, state transitions, and replay protection directly on Soroban.
- **Untrusted Off-Chain Layers:** Backend APIs, indexers, and agent runtimes cannot bypass on-chain limits, approve deliveries on behalf of buyers, or release funds without contract state authorization.
- **Explicit Human/Governance Arbitration:** Disputes in `TrustEscrow` are resolved exclusively by the designated `arbitrator` address—never by an unverified AI oracle.

## 2. Threat Matrix & Mitigations

| Threat | Target | On-Chain Mitigation | Verified By |
| :--- | :--- | :--- | :--- |
| Unauthorized agent registration / hijacking | `AgentRegistry` | `owner.require_auth()` required on registration, updates, key rotation, and transfers | `test_unauthorized_registration_without_owner_auth_panics` |
| Revoked agent reactivation / key bypass | `AgentRegistry` | `AgentStatus::Revoked` is permanent; old key invalidated immediately upon `rotate_agent_key` | `test_suspend_reactivate_and_permanent_revocation`, `test_update_and_key_rotation_lifecycle` |
| Spending quota bypass via concurrent/repeated requests | `PolicyManager` | Atomic `reserved_amount` accounting (`spent + reserved + amount <= max_cumulative`) + persistent `request_id` replay lock | `test_create_check_authorize_and_record_spend`, `invariant_quota_never_exceeded_across_mixed_reserve_commit_release_sequence` |
| Replay of released or committed spend requests | `PolicyManager` | `Reservation(request_id)` records remain in persistent storage after `Committed` or `Released` | `test_replay_protection_and_reservation_release` |
| Spending under expired or revoked policy | `PolicyManager` | Timestamp check (`valid_from <= now < expires_at`) and permanent `PolicyStatus::Revoked` check on every `check_policy` / `authorize_spend` | `test_activation_window_and_expiry_enforcement`, `invariant_revoked_policy_blocks_even_authorized_spender_contract` |
| Provider self-approval of delivery | `TrustEscrow` | Explicit `caller == provider_owner -> SelfApprovalForbidden` guard + `caller == buyer_owner` check | `test_full_happy_path_lifecycle_and_token_custody` |
| Double settlement / refund + settlement | `TrustEscrow` | `Settled`, `Refunded`, and `Cancelled` are terminal states; CEI state mutation before `token::Client::transfer` | `test_full_happy_path_lifecycle_and_token_custody`, `test_timeout_refund_and_duplicate_refund_protection`, `invariant_token_conservation_and_no_over_release_across_outcomes` |
| Arbitrary buyer withdrawal of locked/disputed funds | `TrustEscrow` | `request_refund` only permitted in `Funded \| InProgress` when `now >= deadline`; blocked in `EvidenceSubmitted`, `Approved`, `Disputed`, `Settled` | `test_timeout_refund_and_duplicate_refund_protection`, `test_dispute_and_arbitrator_split_resolution` |
| Over-release or integer overflow in dispute payouts | `TrustEscrow` | `checked_add`, non-negative payout guards, strict `buyer_payout + provider_payout == funded_amount` | `test_dispute_and_arbitrator_split_resolution`, `invariant_dispute_overflow_boundary_rejected_safely` |
| State corruption on failed transitions | `TrustEscrow` | All preconditions checked before any state mutation or storage write | `invariant_invalid_transitions_never_mutate_state` |

## 3. Unresolved Risks & Explicit Limitations (Phase 1)

1. **Independent Audit:** Automated unit, adversarial, and invariant tests do **not** replace a third-party smart-contract security audit.
2. **Cross-Contract Enforcement Composition:** In Phase 1, `AgentRegistry`, `PolicyManager`, and `TrustEscrow` are independently testable with clean authorization hooks (`is_agent_active`, `set_authorized_spender`, `set_proof_verifier`). End-to-end live Testnet deployment and cross-contract wiring are scheduled for Phase 2.
3. **Proof Verification & Reputation:** `ProofVerifier` (Phase 5) and `ReputationRegistry` (Phase 7) remain minimal scaffolds; no cryptographic proof or reputation guarantees are claimed in Phase 1.
4. **Arbitrator Liveness:** If an agreement enters `Disputed` and the designated `arbitrator` key is permanently lost, funds remain locked in `TrustEscrow`. Production deployments should use a multisig/governance arbitrator address.
