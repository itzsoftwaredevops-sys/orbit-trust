# Release Notes — ORBIT TRUST `v0.1.0-rc.1` (Phase 1 Contract Infrastructure)

**Date:** 2026-12-16
**Tag:** `v0.1.0-rc.1` (local annotated tag — not pushed or deployed)
**Baseline:** Phase 0 commit `0b7f08178da548412a46c766df6292e473558d37`

## Highlights

- **`AgentRegistry` (`contracts/agent_registry`, 14 exports, 12,344 bytes Wasm):** Full on-chain agent registration, metadata URI/hash commitments, ownership transfer, suspension/reactivation, permanent revocation, key rotation with version increment, owner/admin authorization, typed events, and 30-day persistent/instance TTL extension.
- **`PolicyManager` (`contracts/policy_manager`, 14 exports, 17,557 bytes Wasm):** On-chain delegated spending policies enforcing allowed asset, counterparty allowlist, activation/expiry window, per-tx cap, cumulative quota, atomic spend reservations (`authorize_spend` / `record_spend` / `release_reservation`), permanent `request_id` replay protection, pause/activate/revoke lifecycle, and authorized spender contract whitelisting.
- **`TrustEscrow` (`contracts/trust_escrow`, 16 exports, 19,209 bytes Wasm):** Full 9-state conditional escrow (`Created`, `Funded`, `InProgress`, `EvidenceSubmitted`, `Approved`, `Settled`, `Disputed`, `Refunded`, `Cancelled`) with real Stellar Asset Contract token custody (`token::Client::transfer`), Checks-Effects-Interactions ordering, provider self-approval prevention, deterministic timeout refunds, explicit human/governance arbitrator dispute split resolution, and a `ProofVerifier` integration hook.
- **Security & Invariant Test Suites:** 28/28 Rust tests passing across unit, adversarial, unmocked `require_auth()`, overflow boundary, and global token conservation invariant suites.

## Storage & Interface Changes

- All three core contracts transitioned from Phase 0 `version()` scaffolds to full persistent + instance storage schemas documented in [CONTRACT_SPECIFICATION.md](contracts/CONTRACT_SPECIFICATION.md).
- Error code ranges standardized: `100..=199` (`AgentRegistry`), `200..=299` (`PolicyManager`), `300..=399` (`TrustEscrow`).

## Known Limitations

- `ProofVerifier` (Phase 5) and `ReputationRegistry` (Phase 7) remain minimal `version()` scaffolds (352 bytes Wasm each).
- No contracts have been deployed to Stellar Testnet yet (scheduled for Phase 2).
- Automated tests do not substitute for an independent smart-contract security audit.
