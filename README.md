# ORBIT TRUST

**Trust Every Agent. Verify Every Action. Settle Every Promise.**

**ORBIT TRUST** is decentralized trust, authorization, escrow, cryptographic verification, and agentic payment infrastructure for autonomous AI agents built on **Stellar Testnet (Protocol 30)** and **Soroban (Rust)**.

> **Release Candidate:** `v1.0.0-rc.2` · **Network:** Stellar Testnet (`Protocol 30`) · **Security Assessment:** Phase 9 Verdict `B — CONDITIONALLY PASSED` (internal independent-style verification; not a third-party external audit).
> **Live Public Judge Demo:** [https://orbit-trust.xyz](https://orbit-trust.xyz) (read-only Next.js console) · [https://api.orbit-trust.xyz/ready](https://api.orbit-trust.xyz/ready) (read-only Fastify API + Neon PostgreSQL snapshot)
> **Start Here (Judges):** [Submission Overview](submission/SUBMISSION.md) · [Live Stellar Testnet Evidence](docs/STELLAR_TESTNET_EVIDENCE.md) · [2–3 Min Demo Script](docs/DEMO_SCRIPT.md) · [Security & Trust Model](docs/SECURITY_AND_TRUST_MODEL.md)
>
> *Public demo scope:* Strictly **read-only** on **Stellar Testnet (`Protocol 30`)** — auth, paid, and mutating routes return `404 JUDGE_READ_ONLY`. Historical on-chain evidence and the saved Neon snapshot are dated `2026-12-16`; live Stellar Testnet RPC health is queried separately. Render Free sleeps after 15 minutes of inactivity (~60s cold wake; open `/ready` or click **Retry now**).

---

## 1. The Problem

Autonomous AI agents are beginning to purchase data, invoke paid APIs, and contract services from other agents—yet today's infrastructure forces an unsafe binary choice:

1. **Unrestricted Wallet Custody:** Giving an agent a private key grants unlimited spending power with no enforceable per-transaction cap, cumulative budget, or counterparty allowlist.
2. **Opaque Off-Chain Trust:** Existing API keys and backend databases cannot prove to a counterparty that an agent's identity, spending permission, delivery evidence, or historical reputation actually happened on-chain.

**ORBIT TRUST's Core Principle:** AI agents should never receive unrestricted authority over funds. Their identities, spending permissions, service agreements, execution evidence, payments, and reputation must be independently verifiable.

---

## 2. Architecture Overview

```mermaid
flowchart TB
  subgraph Clients["Interfaces & Autonomous Agents"]
    RB["ResearchBot (Buyer Agent)"]
    DA["DataAgent (Provider Agent)"]
    DASH["Next.js 15.5.31 Dashboard (apps/dashboard)"]
    SDK["@orbit-trust/sdk (Browser / Server / Types)"]
  end

  subgraph Backend["Off-Chain Coordination & Indexing (Non-Authoritative)"]
    API["Fastify 5 REST v1 API + x402 V2 Paid Resource Server"]
    PG["PostgreSQL Read-Model, Receipts & Audit Log"]
    IDX["StellarEventIndexer (5-Contract Replay-Safe)"]
    PAY["@orbit-trust/payment-gateway (@x402/stellar@2.34.0 + MPP Adapter)"]
  end

  subgraph Chain["Stellar Testnet — Protocol 30 (Authoritative Financial & Proof Layer)"]
    AR["AgentRegistry"]
    PM["PolicyManager"]
    TE["TrustEscrow"]
    PV["ProofVerifier (Ed25519 · ML-DSA-44 · Groth16 BN254)"]
    RR["ReputationRegistry"]
  end

  RB --> API
  DA --> API
  DASH --> SDK
  SDK --> API
  API --> PG
  API --> PAY
  PAY --> Chain
  IDX --> Chain
  IDX --> PG
  API --> Chain
```

> **Authoritative Separation:** Soroban smart contracts on Stellar Testnet are the sole authority for ownership, spending limits, escrow custody, cryptographic proof records, and immutable reputation records. PostgreSQL is strictly a query/indexing cache and operational audit log.

---

## 3. Live Stellar Testnet Contracts (Protocol 30)

All **5 Soroban smart contracts** are deployed, initialized, and independently RPC-verified (`version() === 1`) on **Stellar Testnet** (`Test SDF Network ; September 2015`). See [deployments/testnet/deployment-manifest.json](deployments/testnet/deployment-manifest.json) and [docs/STELLAR_TESTNET_EVIDENCE.md](docs/STELLAR_TESTNET_EVIDENCE.md).

| Contract | Testnet Contract ID | WASM SHA-256 (prefix) | Explorer |
| :--- | :--- | :--- | :--- |
| **`AgentRegistry`** | `CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP` | `5bad017d205ceb12...` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP) |
| **`PolicyManager`** | `CBC2XWMXXM4SGH35NDUAM6DO2NEB6KJPSYWJF3HZVINHHXHWWBSMJYR7` | `94cd80f6acb96d6e...` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CBC2XWMXXM4SGH35NDUAM6DO2NEB6KJPSYWJF3HZVINHHXHWWBSMJYR7) |
| **`TrustEscrow`** | `CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX` | `0f34057deea3f333...` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX) |
| **`ProofVerifier`** | `CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV` | `abd1345688a1cf21...` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV) |
| **`ReputationRegistry`** | `CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5` | `897439f8ebba3ffd...` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5) |

---

## 4. Verifiable Flagship Testnet Transactions

All hashes below were independently confirmed via Soroban RPC in Phase 9 ([phase9-reconciliation-evidence.json](deployments/testnet/phase9-reconciliation-evidence.json)):

| Workflow Milestone | Transaction Hash | Ledger | Explorer |
| :--- | :--- | :--- | :--- |
| **Phase 4 Autonomous Escrow Settlement (`1.0 XLM`, ResearchBot → DataAgent)** | `5fdc7bdcf9e8bae118abe8e1821f4daa37a1cda8892db8d2ab067d7190f02b24` | `6278648` | [View Tx](https://stellar.expert/explorer/testnet/tx/5fdc7bdcf9e8bae118abe8e1821f4daa37a1cda8892db8d2ab067d7190f02b24) |
| **Phase 5 On-Chain Ed25519 Verification (`ProofVerifier`)** | `0052f51c50872ba9084225675c2e8000577b5aa33e299e3b3410ca68f4fd6a6e` | `6279249` | [View Tx](https://stellar.expert/explorer/testnet/tx/0052f51c50872ba9084225675c2e8000577b5aa33e299e3b3410ca68f4fd6a6e) |
| **Phase 5 On-Chain ML-DSA-44 Verification (NIST FIPS 204)** | `48698a7e4be402be85ab2230b945297d7d7716ca05abc6aebfd1526890b394f0` | `6279251` | [View Tx](https://stellar.expert/explorer/testnet/tx/48698a7e4be402be85ab2230b945297d7d7716ca05abc6aebfd1526890b394f0) |
| **Phase 5 On-Chain Groth16 BN254 Spending-Limit ZK Proof** | `b806e16a99ca3e7cffa8b7563e2948ab0de05ca84e6e72e7417078a8ae5811ba` | `6279253` | [View Tx](https://stellar.expert/explorer/testnet/tx/b806e16a99ca3e7cffa8b7563e2948ab0de05ca84e6e72e7417078a8ae5811ba) |
| **Phase 6 x402 V2 Paid HTTP Settlement (`0.5 XLM`, `@x402/stellar@2.34.0`)** | `238d97d6a7b75064b3575d4a13d12c8d57d0dc915365dededd141e00c51840aa` | `6279526` | [View Tx](https://stellar.expert/explorer/testnet/tx/238d97d6a7b75064b3575d4a13d12c8d57d0dc915365dededd141e00c51840aa) |
| **Phase 7 Reputation Completion Record (`ReputationRegistry`)** | `e9d6657efd192a7c276fcf1b9fbe5675fd3709e1c1a86b2271e4729d63e6c57d` | `6279977` | [View Tx](https://stellar.expert/explorer/testnet/tx/e9d6657efd192a7c276fcf1b9fbe5675fd3709e1c1a86b2271e4729d63e6c57d) |

---

## 5. Key Capabilities & Honest Boundaries

- **Agent Identity & Spending Policies:** On-chain registration, key rotation, revocation, per-tx caps, cumulative quotas, and counterparty allowlists (`AgentRegistry` + `PolicyManager`).
- **Agent-to-Agent Conditional Escrow:** Full `TrustEscrow` state machine (`CREATED → FUNDED → IN_PROGRESS → EVIDENCE_SUBMITTED → APPROVED → SETTLED`, plus `DISPUTED`, `REFUNDED`, `CANCELLED`). Providers cannot self-approve; double settlement is rejected on-chain. See [docs/AGENT_TO_AGENT_WORKFLOW.md](docs/AGENT_TO_AGENT_WORKFLOW.md).
- **x402 V2 Agentic Payments & MPP Adapter:** Live HTTP `402 Payment Required` → policy-gated `@x402/stellar@2.34.0` Soroban auth signing → Testnet settlement → RPC-verified PostgreSQL receipt → HTTP `409` replay rejection. `MppProtocolAdapter` implements authentic MPP header parsing/validation and truthfully reports `stellarMethodSupported: false` pending a ratified Stellar MPP payment method spec.
- **Cryptographic Proof Verification (`ProofVerifier`):** Native Protocol 30 on-chain verification for Ed25519, NIST FIPS 204 ML-DSA-44 attestations, and Groth16 BN254 spending-limit proofs. *Honest boundary:* ML-DSA-44 verifies application-level attestations (it does not make Stellar network Ed25519 transaction signatures quantum-resistant); Groth16 uses a deterministic demonstration setup seed (not an MPC ceremony); signatures prove key possession and message integrity, not real-world factual truth. See [docs/PROOF_VERIFICATION.md](docs/PROOF_VERIFICATION.md).
- **Verifiable Reputation (`ReputationRegistry` & `reputation-score-v1`):** Immutable on-chain records with issuer bitmasks and linked superseding corrections, paired with deterministic off-chain basis-point scoring (`authoritative: false`), sample-size confidence dampening, and Anti-Sybil pattern flags. See [docs/REPUTATION_MODEL.md](docs/REPUTATION_MODEL.md).

---

## 6. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Smart Contracts** | Rust `1.99.1`, `soroban-sdk 30.0.0`, `stellar-cli 30.0.1` (`wasm32v1-none`) |
| **Backend & Indexer** | Node.js `24.19.0`, TypeScript `5.8`, Fastify `5.2.1`, PostgreSQL (`pg 8.14.1`), `@stellar/stellar-sdk 17.4.0` |
| **Agentic Payments** | Official `@x402/core 2.34.0`, `@x402/stellar 2.34.0`, modular MPP adapter |
| **Frontend & SDK** | Next.js `15.5.31` (App Router), React `19.1.0`, Tailwind CSS `4.1.8`, Lucide `0.511.0`, `@orbit-trust/sdk@0.8.0-rc.1` |

---

## 7. Quickstart (Local Development & SDK)

```bash
# 1. Copy environment template & install dependencies
cp .env.example .env
npm install

# 2. Verify live Stellar Testnet RPC connectivity (Protocol 30)
npm run check:testnet

# 3. Typecheck, build TypeScript workspaces, and run Rust contract tests
npm run typecheck
npm run build:ts
cargo test --workspace

# 4. Run runnable SDK examples against local API + PostgreSQL + Stellar Testnet
node scripts/run-phase8-sdk-examples.mjs
```

### `@orbit-trust/sdk` Snippet

```ts
import { OrbitTrust } from '@orbit-trust/sdk';

const orbit = new OrbitTrust({
  baseUrl: 'http://127.0.0.1:4000/api/v1',
  network: 'stellar:testnet',
});

const [network, contracts, profile] = await Promise.all([
  orbit.network.getInfo(),
  orbit.network.getContracts(),
  orbit.reputation.getAgent('081ea8e930f815fa380360993555c337359dc19b009dc5735870ce2510f176c2'),
]);
```

Full developer setup & dashboard startup: [docs/DEVELOPER_QUICKSTART.md](docs/DEVELOPER_QUICKSTART.md).

---

## 8. Security Considerations & Known Limitations

- **Internal Verification Only:** Phase 9 (`v0.9.0-rc.1`) achieved Verdict `B — CONDITIONALLY PASSED` via manual review, 700-case property-based fuzzing, cross-phase adversarial suites, and live Testnet RPC reconciliation. It is **not** a third-party external audit or formal verification.
- **Known Residual Dependency Risks:** `npm audit --omit=dev` retains two upstream major-breaking items: `postcss <= 8.5.22` inside `next@15.5.31` (build-time static CSS only; zero user CSS input) and `zod@3` (`GHSA-mrhx-c7xc-m3w5`; mitigated by Fastify's `256 KB` body cap and bounded `.max()` schemas).
- **Testnet Only:** All deployments, wallets, and assets are strictly **Stellar Testnet** (`Protocol 30`). Mainnet deployment requires an external security audit, Groth16 MPC ceremony, and multisig contract administration.
- Full details: [docs/SECURITY_AND_TRUST_MODEL.md](docs/SECURITY_AND_TRUST_MODEL.md) and [docs/security/phase9/PHASE_9_FINDINGS_REGISTER.md](docs/security/phase9/PHASE_9_FINDINGS_REGISTER.md).

---

## 9. Roadmap

- **Completed (Phases 0–10):** 5 Soroban contracts live on Testnet, Fastify REST v1 API, PostgreSQL + 5-contract replay-safe event indexer, autonomous `ResearchBot` ↔ `DataAgent` escrow, on-chain Ed25519 / ML-DSA-44 / Groth16 BN254 verification, live x402 V2 payments, `ReputationRegistry` + `reputation-score-v1`, Next.js 15 Dashboard, `@orbit-trust/sdk`, Phase 9 security verification, and Phase 10 hackathon submission package.
- **Post-Hackathon:** External third-party smart-contract & cryptographic audit, Groth16 MPC setup ceremony, multisig contract governance, `zod@4` & `next@16` upgrades, public npm publication of `@orbit-trust/sdk`, and Stellar MPP method integration once ratified.

---

## 10. License & Contributing

- License: [MIT](LICENSE)
- Contributing: [CONTRIBUTING.md](CONTRIBUTING.md)
- Security Policy: [SECURITY.md](SECURITY.md)
- Engineering Rules: [AGENTS.md](AGENTS.md)
