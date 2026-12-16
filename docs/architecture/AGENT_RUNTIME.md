# ORBIT TRUST — Autonomous AI Agent Runtime Architecture (Phase 4)

## 1. Core Principle: Every AI Action Must Earn Permission

ORBIT TRUST separates **autonomous decision-making** from **financial and identity authority**:
- **`ResearchBot` (Buyer Agent — `apps/agent-runtime/src/buyer-agent.ts`):** Evaluates capabilities, runs off-chain pre-flight policy checks (`@orbit-trust/policy-engine`), creates/funds escrow through `PolicyManager` + `TrustEscrow`, independently verifies `DataAgent`'s Ed25519 signed evidence against the on-chain registered key commitment, and approves delivery.
- **`DataAgent` (Provider Agent — `apps/agent-runtime/src/provider-agent.ts`):** Advertises `structured-research-package-v1` (1 XLM), validates proposal terms, executes the deterministic **Structured Research Data Package** task (explicitly labeled `SYNTHETIC_TEST_DATA`, zero paid LLM dependency), signs the canonical SHA-256 commitment with Ed25519, stores the envelope in `LocalEvidenceStore`, and submits the hash on-chain.

## 2. Enforcement Layer Mapping

| Workflow Stage | Actor | Enforcement Layer | Authoritative Source |
| :--- | :--- | :--- | :--- |
| Agent Registration & Key Binding | ResearchBot / DataAgent | `SOROBAN_CONTRACT` | `AgentRegistry` (`CCWUS...`) |
| Spending Policy & Quota Enforcement | ResearchBot | `SOROBAN_CONTRACT` (+ off-chain preflight) | `PolicyManager` (`CBC2X...`) |
| Agreement Creation & 1 XLM Custody | ResearchBot | `SOROBAN_CONTRACT` | `TrustEscrow` (`CDBYN...`) + XLM SAC |
| Deterministic Task & Ed25519 Signing | DataAgent | `AGENT_RUNTIME` + `CRYPTO_VERIFIER` | `LocalEvidenceStore` + Ed25519 |
| Evidence Integrity & Signer Check | ResearchBot | `CRYPTO_VERIFIER` | Trusted `AgentRegistry` key commitment |
| Approval & 1 XLM Release | ResearchBot / DataAgent | `SOROBAN_CONTRACT` | `TrustEscrow` (CEI + `#312`/`#315` guards) |
| Event Indexing & Query API | Indexer / API | `EVENT_INDEXER` / `API` | PostgreSQL + Soroban RPC `getTransaction` |
