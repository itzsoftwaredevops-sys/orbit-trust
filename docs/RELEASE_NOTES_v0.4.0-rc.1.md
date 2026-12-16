# Release Notes — ORBIT TRUST `v0.4.0-rc.1` (Phase 4 Autonomous AI Agent Runtime)

**Date:** 2026-12-16
**Tag:** `v0.4.0-rc.1` (local annotated tag — not pushed or published to GitHub)
**Phase 3 Baseline:** `d75eb26058b048a5a37e529f5775c1c154c9d329` (`v0.3.0-rc.1`)

## Highlights

- **`@orbit-trust/crypto`:** Deterministic JSON canonicalization, SHA-256 key/payload commitments, and real Ed25519 evidence signing & verification bound to registered `AgentRegistry` keys.
- **`@orbit-trust/policy-engine` & `@orbit-trust/evidence-service`:** Exact `BigInt` off-chain spending pre-flight evaluator (explicitly non-authoritative) and local filesystem evidence store (`./data/evidence`).
- **`@orbit-trust/agent-runtime` & `@orbit-trust/demo-agents`:** Independent `ResearchBot` (Buyer) and `DataAgent` (Provider) agents executing a complete 11-transaction live Stellar Testnet escrow lifecycle (1 XLM settled on ledger `6278648`, TX `5fdc7bdcf9e8bae118abe8e1821f4daa37a1cda8892db8d2ab067d7190f02b24`), with all 11 newly emitted events indexed into PostgreSQL (`34` total indexed Testnet events).
- **`@orbit-trust/api` & `@orbit-trust/web`:** Added `POST /api/v1/evidence/verify`, `GET /api/v1/agent-runtime/demo-evidence`, and a dark-first live demo web console displaying real Testnet metrics, agent identities, verified evidence, and clickable Stellar Expert links.
- **Adversarial Security Suite (`tests/security/phase4-adversarial.test.mjs`):** Verified Ed25519 forgery/tampering/replay rejection, policy over-limit/revoked rejection, cross-user BOLA `403` rejection, and live Testnet Soroban contract error `#312` (`AlreadySettled`) & `#315` (`SelfApprovalForbidden`).
