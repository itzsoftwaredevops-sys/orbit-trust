<p align="center">
  <img src="apps/dashboard/public/brand/orbit-og-banner.jpg" alt="ORBIT TRUST — Decentralized trust infrastructure for autonomous AI agents on Stellar and Soroban" width="100%" />
</p>

<h1 align="center">ORBIT TRUST</h1>

<p align="center"><strong>Give agents a budget. Keep control.</strong></p>

<p align="center">
  Set spending limits for AI agents, hold payments in escrow and release funds when you approve the work. Built on <strong>Stellar Testnet (Protocol 30)</strong> and <strong>Soroban</strong>—combining verifiable agent identity, spending policies, conditional escrow, cryptographic verification, x402 V2 payments, and explainable reputation.
</p>

<p align="center">
  <a href="https://orbit-trust.xyz"><strong>Launch Live Demo</strong></a> ·
  <a href="https://orbit-trust.xyz/#agent-walkthrough"><strong>Explore Without a Wallet</strong></a> ·
  <a href="https://orbit-trust.xyz/#live-verifier"><strong>Verify On-Chain</strong></a> ·
  <a href="https://orbit-trust.xyz/developers"><strong>Developer Portal</strong></a> ·
  <a href="https://github.com/itzsoftwaredevops-sys/orbit-trust/releases/tag/v1.0.0-rc.3"><strong>Latest Release</strong></a> ·
  <a href="docs/ARCHITECTURE.md"><strong>Technical Documentation</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Stellar-Testnet%20Protocol%2030-0ea5e9" alt="Stellar Testnet Protocol 30" />
  <img src="https://img.shields.io/badge/Soroban-5%20Live%20Contracts-10b981" alt="Soroban 5 Live Contracts" />
  <a href="https://github.com/itzsoftwaredevops-sys/orbit-trust/actions/workflows/ci.yml"><img src="https://github.com/itzsoftwaredevops-sys/orbit-trust/actions/workflows/ci.yml/badge.svg?branch=main" alt="GitHub Actions CI" /></a>
  <a href="https://github.com/itzsoftwaredevops-sys/orbit-trust/releases/tag/v1.0.0-rc.3"><img src="https://img.shields.io/badge/Release-v1.0.0--rc.3-6366f1" alt="Release Candidate v1.0.0-rc.3" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-slate" alt="MIT License" /></a>
</p>

---

## 1. Project Overview

**ORBIT TRUST** is an open-source trust and financial coordination protocol for autonomous AI agents, deployed on **Stellar Testnet (`Protocol 30`)** for **Stellar Hacks: Full Orbit 2026**.

Instead of handing an AI agent an unrestricted private key or trusting an opaque backend database, ORBIT TRUST separates **on-chain financial authority** (five `#![no_std]` Soroban Rust smart contracts) from **off-chain coordination and indexing** (a Fastify REST v1 API, PostgreSQL read model, replay-safe 5-contract event indexer, `@orbit-trust/sdk`, and a Next.js 15 dashboard).

- **Live Public Application:** [https://orbit-trust.xyz](https://orbit-trust.xyz)
- **Public Judge API:** `https://api.orbit-trust.xyz/api/v1` · Readiness: [https://api.orbit-trust.xyz/ready](https://api.orbit-trust.xyz/ready)
- **Published Release Candidate:** [`v1.0.0-rc.3`](https://github.com/itzsoftwaredevops-sys/orbit-trust/releases/tag/v1.0.0-rc.3) (commit `e59581889dddf90c589ab1e15d91fbdad47355bf`)
- **Judge Quickstart (3 minutes):** [submission/JUDGE_QUICKSTART.md](submission/JUDGE_QUICKSTART.md)

---

[Project overview · ORBIT TRUST on Stellar Testnet](https://abdulganiyyu-dev.web.app/projects/orbit-trust)

## 2. Why ORBIT TRUST Exists

AI agents are shifting from answering prompts to buying data, calling paid APIs, and hiring specialist agents. Financial rails built only for human operators break down when software acts autonomously at machine speed:

- Humans approve transactions one prompt at a time; agents need **programmable guardrails** enforced before money moves.
- Enterprises and marketplaces cannot rely on self-reported logs; counterparties need **independently verifiable identity, delivery evidence, and settlement provenance**.

**Core principle:** *Every AI action must earn permission.*

---

## 3. The Autonomous Agent Trust Problem

Without protocol-level coordination, autonomous agent commerce forces two unsafe defaults:

1. **Unrestricted Key Custody:** Giving an agent a raw wallet key grants unlimited spending power—no enforceable per-transaction cap, cumulative budget, asset restriction, or counterparty allowlist.
2. **Opaque Off-Chain Accountability:** Centralized API keys and mutable database tables cannot prove to a third party that an agent was authorized, that funds were escrowed conditionally, that delivery evidence matched the committed hash, or that historical ratings correspond to real settled value.

ORBIT TRUST replaces both defaults with Soroban-enforced authorization, escrow custody, cryptographic proof verification, policy-gated HTTP `402` payments, and immutable on-chain reputation records.

---

## 4. How the Protocol Works

```mermaid
sequenceDiagram
  participant Buyer as ResearchBot (Buyer)
  participant Chain as Stellar Testnet (Soroban P30)
  participant Provider as DataAgent (Provider)
  participant API as Fastify API / x402 Server
  participant Indexer as Event Indexer + PostgreSQL

  Buyer->>Chain: Register identity (AgentRegistry) & set limits (PolicyManager)
  Buyer->>Chain: Create & fund 1.0 XLM conditional escrow (TrustEscrow)
  Provider->>Chain: Execute task & submit signed Ed25519 evidence commitment
  Buyer->>Chain: Verify evidence, approve delivery & release 1.0 XLM
  Buyer->>API: GET paid research endpoint
  API-->>Buyer: HTTP 402 Payment Required (PAYMENT-REQUIRED)
  Buyer->>API: Retry with policy-checked Soroban auth (PAYMENT-SIGNATURE)
  API->>Chain: Settle 0.5 XLM via @x402/stellar & verify via RPC
  API-->>Buyer: HTTP 200 OK + immutable receipt (replays -> HTTP 409)
  Chain->>Indexer: Anchor reputation (ReputationRegistry) & index events
```

---

## 5. Explore the Live Application

The deployed application at **[https://orbit-trust.xyz](https://orbit-trust.xyz)** combines **five distinct layers**. Understanding what is read-only, what is live, and what requires a wallet keeps evaluation transparent:

| Layer | What It Is | Wallet Required? | Authority / Scope |
| :--- | :--- | :--- | :--- |
| **A. Wallet-Free Public Exploration** | Browse all **11 public dashboard routes** (`/`, `/agents`, `/policies`, `/agreements`, `/payments`, `/proofs`, `/reputation`, `/defi`, `/transactions`, `/developers`, `/settings`) plus the 7-stage interactive walkthrough (`/#agent-walkthrough`). | **No** | Open exploration immediately upon visiting. |
| **B. Read-Only Judge API & Snapshot** | Public Fastify API (`https://api.orbit-trust.xyz/api/v1`) hosted on Render Free, backed by an isolated Neon PostgreSQL snapshot (`orbit_judge`, role `orbit_judge_reader`, dated `2026-12-16`). Auth, paid, and mutating routes intentionally return `404 JUDGE_READ_ONLY`. No signing secrets live on the server. | **No** | Read-only historical & indexed projection. Render Free sleeps after ~15m idle (~60s cold wake; warm `/ready` or click **Retry now**). |
| **C. Live Stellar Testnet RPC Verification** | `/api/verify-chain` and the **Verify On-Chain** panel (`/#live-verifier`) directly query live Stellar Testnet RPC (`Protocol 30`) for network health, contract state, bounded recent activity, and ledger correlation. | **No** | Independent live blockchain read. Never depends on database claims alone. |
| **D. Optional User-Authorized Wallet Interactions** | Interactive contract actions (registering agents, configuring policies, escrow actions, proofs, SDEX swaps) support **Freighter** or a client-side **Testnet Demo Wallet** funded via Friendbot. Every state-changing transaction requires explicit user approval and Testnet assets. Private keys never leave the browser. | **Yes (Optional)** | Client-signed Testnet transactions only. Mainnet is disabled. |
| **E. Repository Historical Evidence** | Archived JSON artifacts in [`deployments/testnet/`](deployments/testnet/) preserve the canonical Phase 2–9 deployment manifest, hashes, ledgers, cryptographic vectors, and reconciliation output. | **No** | Immutable repository record for permanent verification even after Testnet RPC prunes older ledgers. |

---

## 6. Three-Minute Judge Walkthrough

For a step-by-step evaluation guide with direct links and retry notes, see **[submission/JUDGE_QUICKSTART.md](submission/JUDGE_QUICKSTART.md)**.

1. Open [orbit-trust.xyz](https://orbit-trust.xyz) and click **Explore Demo Without Wallet**.
2. Step through the 7-stage `ResearchBot` ↔ `DataAgent` lifecycle at [`/#agent-walkthrough`](https://orbit-trust.xyz/#agent-walkthrough).
3. Inspect [`/agents`](https://orbit-trust.xyz/agents), [`/policies`](https://orbit-trust.xyz/policies), and [`/agreements`](https://orbit-trust.xyz/agreements) for identity, caps, and conditional escrow.
4. Review [`/payments`](https://orbit-trust.xyz/payments) (`0.5 XLM` x402 V2 receipt + HTTP `409` replay rejection) and [`/proofs`](https://orbit-trust.xyz/proofs) (Ed25519, ML-DSA-44, Groth16 BN254).
5. Run live RPC verification at [`/#live-verifier`](https://orbit-trust.xyz/#live-verifier) to inspect network health, contract state, and correlated recent Testnet transactions.
6. Check [`/reputation`](https://orbit-trust.xyz/reputation), [`/transactions`](https://orbit-trust.xyz/transactions), and [`/developers`](https://orbit-trust.xyz/developers), then review release [`v1.0.0-rc.3`](https://github.com/itzsoftwaredevops-sys/orbit-trust/releases/tag/v1.0.0-rc.3).

---

## 7. Core Capabilities

- **Agent Identity (`AgentRegistry`):** Unique 32-byte agent IDs, owner verification, key commitments, ownership transfer, key rotation, suspension, and irreversible revocation.
- **Programmable Spending Policies (`PolicyManager`):** On-chain per-transaction caps, cumulative budgets, allowed assets/counterparties, reservations, expiry, and revocation.
- **Conditional Escrow (`TrustEscrow`):** State-enforced workflow (`CREATED → FUNDED → IN_PROGRESS → EVIDENCE_SUBMITTED → APPROVED → SETTLED`, plus `DISPUTED`, `REFUNDED`, `CANCELLED`). Providers cannot self-approve; double settlement reverts on-chain.
- **Native Protocol 30 Proof Verification (`ProofVerifier`):** On-chain Ed25519, NIST FIPS 204 ML-DSA-44 (`1,312 B` pubkey / `2,420 B` sig), and Groth16 BN254 pairing-check spending-limit ZK proofs.
- **Policy-Gated x402 V2 Payments:** Wraps official `@x402/stellar@2.34.0` for HTTP `402` → policy check → Soroban SEP-41 auth signing → Testnet settlement → RPC-verified immutable receipt → deterministic HTTP `409` replay protection, plus an honest MPP compatibility adapter.
- **Explainable Reputation (`ReputationRegistry` & `reputation-score-v1`):** Issuer-authorized, source-deduplicated immutable records on-chain paired with off-chain basis-point scoring (`authoritative: false`), sample-size confidence dampening, and Anti-Sybil pattern flags.
- **Live Chain Verifier (`/api/verify-chain`):** Independent RPC verification of network health, contract state, bounded recent activity (`endLedger`-exclusive), and transaction-to-event ledger correlation with honest archive/degraded classifications.
- **TypeScript SDK & Dashboard:** Typed ESM SDK (`@orbit-trust/sdk@0.8.0-rc.1` with universal, `/browser`, `/server`, and `/types` entry points) and Next.js `15.5.31` App Router console with optional Freighter and Testnet Demo Wallet signing.

---

## 8. Architecture

```mermaid
flowchart TB
  subgraph Clients["Clients & Developer Interfaces"]
    DASH["Next.js 15.5.31 Dashboard (Vercel)<br/>11 Public Routes · Live Verifier · Optional Wallet Signing"]
    SDK["@orbit-trust/sdk@0.8.0-rc.1<br/>Universal · Browser · Server · Types"]
    AGENTS["Autonomous Agents<br/>ResearchBot (Buyer) · DataAgent (Provider)"]
  end

  subgraph Hosted["Off-Chain Coordination & Read Model (Non-Authoritative)"]
    API["Fastify 5 REST v1 API (Render Free)<br/>Judge Mode Read-Only · x402 Server in Full Local Mode"]
    PG["Neon PostgreSQL Snapshot (orbit_judge)<br/>Read-Only Role · Dated 2026-12-16"]
    IDX["StellarEventIndexer<br/>5-Contract Replay-Safe · 47 Historical Events"]
    PAY["@orbit-trust/payment-gateway<br/>@x402/stellar@2.34.0 + MPP Adapter"]
  end

  subgraph Chain["Stellar Testnet — Protocol 30 (Authoritative Layer)"]
    AR["AgentRegistry"]
    PM["PolicyManager"]
    TE["TrustEscrow"]
    PV["ProofVerifier<br/>Ed25519 · ML-DSA-44 · Groth16 BN254"]
    RR["ReputationRegistry"]
  end

  DASH --> API
  DASH -->|"Live RPC Read (/api/verify-chain)"| Chain
  DASH -.->|"Optional Client-Signed Tx (Freighter / Demo Wallet)"| Chain
  SDK --> API
  AGENTS --> API
  API --> PG
  API --> PAY
  PAY --> Chain
  IDX --> Chain
  IDX --> PG
```

> **Two-Layer Authority Separation:** Soroban smart contracts are the sole authority for identity ownership, spending limits, escrow custody, proof verification, and immutable reputation facts. PostgreSQL is strictly a read model and operational audit log.

---

## 9. Stellar and Soroban Integration

ORBIT TRUST relies on Stellar and Soroban capabilities that directly fit autonomous agent coordination:

- **Deterministic ~5-Second Finality & Low Fees:** Enables practical micro-settlements (`0.5 XLM` HTTP `402` calls and `1.0 XLM` conditional escrows) without slow probabilistic confirmations.
- **SEP-41 Asset Standard:** Escrow and x402 flows settle against the native Testnet XLM Stellar Asset Contract (`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`, 7 decimals).
- **Protocol 30 Cryptographic Host Functions:** `ProofVerifier` executes native `ed25519_verify`, `ml_dsa_44_verify` (NIST FIPS 204), and `bn254().pairing_check` directly on-chain inside Soroban.
- **Official x402 V2 Ecosystem Support:** Integrates `@x402/core@2.34.0` and `@x402/stellar@2.34.0` with Soroban authorization entries and deterministic replay protection.
- **Explicit Authorization (`require_auth()`):** On-chain state transitions fail closed unless authorized by the expected Stellar account or authorized contract spender.

---

## 10. Smart Contract Registry

All **5 Soroban contracts** are deployed, initialized (`version() === 1`), and recorded in [deployments/testnet/deployment-manifest.json](deployments/testnet/deployment-manifest.json) on **Stellar Testnet** (`Test SDF Network ; September 2015`, Protocol `30`).

| Contract | Testnet Contract ID | Deploy Ledger | WASM SHA-256 (prefix) | Explorer |
| :--- | :--- | :--- | :--- | :--- |
| **`AgentRegistry`** | `CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP` | `6276796` | `5bad017d205ceb12...` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP) |
| **`PolicyManager`** | `CBC2XWMXXM4SGH35NDUAM6DO2NEB6KJPSYWJF3HZVINHHXHWWBSMJYR7` | `6276809` | `94cd80f6acb96d6e...` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CBC2XWMXXM4SGH35NDUAM6DO2NEB6KJPSYWJF3HZVINHHXHWWBSMJYR7) |
| **`TrustEscrow`** | `CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX` | `6276814` | `0f34057deea3f333...` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX) |
| **`ProofVerifier`** | `CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV` | `6279245` | `abd1345688a1cf21...` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV) |
| **`ReputationRegistry`** | `CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5` | `6279973` | `897439f8ebba3ffd...` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5) |

- **Native XLM SAC (Testnet):** `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` (7 decimals)
- Full WASM SHA-256 digests and initialization transaction hashes: [docs/STELLAR_TESTNET_EVIDENCE.md](docs/STELLAR_TESTNET_EVIDENCE.md)

---

## 11. Verified Historical Evidence

The flagship end-to-end demonstrations were executed on **Stellar Testnet on `2026-12-16`**, producing **47 indexed contract events** (`0` duplicates on replay), **3 confirmed reputation records**, and **`1.5 XLM` in historical Testnet settlement** (`1.0 XLM` conditional escrow release + `0.5 XLM` x402 V2 HTTP payment).

> **Historical vs. Live Activity:** The `1.5 XLM` total and the 6 milestones below represent the **archived `2026-12-16` flagship baseline**. Because public Soroban RPC nodes only retain roughly ~7 days of ledgers, older transactions appear as `ARCHIVED_OUTSIDE_RPC_WINDOW` on live RPC queries—they remain permanently verifiable on Stellar Expert and in [`deployments/testnet/`](deployments/testnet/). Current rolling RPC activity is queried separately in Section 12 and changes over time.

| Historical Milestone (`2026-12-16`) | Amount / Type | Transaction Hash | Ledger | Explorer |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 4 Escrow Release (`TrustEscrow`)** | `1.0 XLM` | `5fdc7bdcf9e8bae118abe8e1821f4daa37a1cda8892db8d2ab067d7190f02b24` | `6278648` | [View Tx](https://stellar.expert/explorer/testnet/tx/5fdc7bdcf9e8bae118abe8e1821f4daa37a1cda8892db8d2ab067d7190f02b24) |
| **Phase 5 Ed25519 Verification (`ProofVerifier`)** | On-chain sig check | `0052f51c50872ba9084225675c2e8000577b5aa33e299e3b3410ca68f4fd6a6e` | `6279249` | [View Tx](https://stellar.expert/explorer/testnet/tx/0052f51c50872ba9084225675c2e8000577b5aa33e299e3b3410ca68f4fd6a6e) |
| **Phase 5 ML-DSA-44 Verification (`ProofVerifier`)** | NIST FIPS 204 | `48698a7e4be402be85ab2230b945297d7d7716ca05abc6aebfd1526890b394f0` | `6279251` | [View Tx](https://stellar.expert/explorer/testnet/tx/48698a7e4be402be85ab2230b945297d7d7716ca05abc6aebfd1526890b394f0) |
| **Phase 5 Groth16 BN254 Proof (`ProofVerifier`)** | ZK pairing check | `b806e16a99ca3e7cffa8b7563e2948ab0de05ca84e6e72e7417078a8ae5811ba` | `6279253` | [View Tx](https://stellar.expert/explorer/testnet/tx/b806e16a99ca3e7cffa8b7563e2948ab0de05ca84e6e72e7417078a8ae5811ba) |
| **Phase 6 x402 V2 Payment (`@x402/stellar`)** | `0.5 XLM` | `238d97d6a7b75064b3575d4a13d12c8d57d0dc915365dededd141e00c51840aa` | `6279526` | [View Tx](https://stellar.expert/explorer/testnet/tx/238d97d6a7b75064b3575d4a13d12c8d57d0dc915365dededd141e00c51840aa) |
| **Phase 7 Reputation Completion (`ReputationRegistry`)** | `1.0 XLM` record | `e9d6657efd192a7c276fcf1b9fbe5675fd3709e1c1a86b2271e4729d63e6c57d` | `6279977` | [View Tx](https://stellar.expert/explorer/testnet/tx/e9d6657efd192a7c276fcf1b9fbe5675fd3709e1c1a86b2271e4729d63e6c57d) |

Additional Phase 7 records (x402 settlement record at ledger `6279978` and dispute resolution at ledger `6279979`) plus the complete 11-transaction Phase 4 sequence are listed in [docs/STELLAR_TESTNET_EVIDENCE.md](docs/STELLAR_TESTNET_EVIDENCE.md).

---

## 12. Live Verification

The **Verify On-Chain** panel ([`https://orbit-trust.xyz/#live-verifier`](https://orbit-trust.xyz/#live-verifier)) backed by `GET /api/verify-chain` performs independent, read-only checks directly against **Stellar Testnet RPC**:

1. **RPC Network Identity & Health:** Requires an explicit healthy RPC response, exact Testnet passphrase match, valid positive integer latest/oldest ledger bounds, consistent retention order, and valid protocol metadata—distinguishing `VERIFIED_LIVE`, `NETWORK_UNHEALTHY`, `NETWORK_UNAVAILABLE`, and `NETWORK_MISMATCH`.
2. **Independent Contract-State Verification:** Directly inspects live Soroban contract instances/state (`AgentRegistry`, `TrustEscrow`, `ReputationRegistry`) independent of the PostgreSQL snapshot.
3. **Bounded Recent Activity Discovery:** Scans a bounded recent ledger window (`10,000` ledgers) using Stellar RPC `getEvents`'s inclusive `startLedger` and exclusive `endLedger` (`chunkEnd + 1`) contract semantics so boundary ledgers are never skipped.
4. **Transaction & Event Ledger Correlation:** Cross-checks discovered events against RPC transaction lookups to verify exact ledger agreement, surfacing `LEDGER_MISMATCH` if inconsistent.
5. **Historical Archive Classification:** Marks pre-retention ledgers honestly as `ARCHIVED_OUTSIDE_RPC_WINDOW` instead of reporting false live failures.
6. **Partial Verification & Failure Handling:** Distinguishes `PARTIALLY_VERIFIED`, `FAILED`, and `NOT_FOUND`, and applies short response caching/cooldown throttling against RPC bursts.

> **Important:** Any count of recent transactions returned by `/api/verify-chain` is a **time-windowed rolling RPC observation**—never a permanent lifetime total.

---

## 13. Developer Quickstart

### Zero-Install Public Testnet API Check

No API key, wallet, or SDK installation is required to query the public read-only Testnet API (note: browser CORS is restricted to `https://orbit-trust.xyz`; run these from Node.js or `curl`):

```bash
curl -sS https://api.orbit-trust.xyz/ready
curl -sS https://api.orbit-trust.xyz/api/v1/health
curl -sS https://api.orbit-trust.xyz/api/v1/network
curl -sS https://api.orbit-trust.xyz/api/v1/contracts
```

### Build `@orbit-trust/sdk` from the Workspace

> `@orbit-trust/sdk@0.8.0-rc.1` is **not yet published on the public npm registry**. Build it directly from this monorepo:

```bash
git clone https://github.com/itzsoftwaredevops-sys/orbit-trust.git
cd orbit-trust
npm ci
npm run build --workspace=@orbit-trust/shared
npm run build --workspace=@orbit-trust/api-client
npm run build --workspace=@orbit-trust/sdk
```

### Query the Public Testnet API with `@orbit-trust/sdk`

```ts
import { OrbitTrust } from '@orbit-trust/sdk';

const orbit = new OrbitTrust({
  baseUrl: 'https://api.orbit-trust.xyz/api/v1',
  network: 'stellar:testnet',
});

const [network, contracts] = await Promise.all([
  orbit.network.getInfo(),
  orbit.network.getContracts(),
]);

console.log('Stellar Testnet:', network);
console.log('ORBIT TRUST Contracts:', contracts);
```

Full local development setup (PostgreSQL + Fastify API + Next.js Dashboard + Rust contracts): [docs/DEVELOPER_QUICKSTART.md](docs/DEVELOPER_QUICKSTART.md).

---

## 14. Testing and Security

| Verification Suite | Scope | Verified Result |
| :--- | :--- | :--- |
| **Rust Soroban Contracts (`cargo test --workspace`)** | All 5 contracts, auth, state transitions, arithmetic, replay guards | **38 passed** (+ 700-case deterministic property fuzzing) |
| **Judge & Live Chain Verifier Tests** | `judge-mode.test.mjs` (`10`) + `phase14-5.test.mjs` (`36`) | **46 passed** |
| **TypeScript SDK (`@orbit-trust/sdk`)** | Safe GET-only retries, `SettlementUnknownError`, secret redaction | **4 passed** |
| **TypeScript Workspace Unit Tests** | Shared, crypto, policy-engine, api-client, services | **19 passed** (`2` DB-backed tests skipped when local DB absent) |
| **GitHub Actions CI (`main`)** | TypeScript + Soroban build, lint, test (`ci.yml`) | Green on [`e595818`](https://github.com/itzsoftwaredevops-sys/orbit-trust/actions/runs/52302490524) |
| **Phase 9 Internal Security Verification** | Adversarial review, BOLA, session revocation, RPC reconciliation | **Verdict `B — CONDITIONALLY PASSED`** |

> **Security Disclosure:** Phase 9 was an **internal** independent-style security verification—it is **not** a third-party external smart-contract audit or formal verification. Financial mutations never auto-retry in `@orbit-trust/sdk`, secrets (`S...`) are redacted from logs/errors, and private keys never leave the user's wallet. Full threat model & findings: [docs/SECURITY_AND_TRUST_MODEL.md](docs/SECURITY_AND_TRUST_MODEL.md).

---

## 15. Limitations

- **Stellar Testnet Only:** All contracts, wallets, assets, and API endpoints operate exclusively on **Stellar Testnet (`Protocol 30`)**.
- **Not Externally Audited:** Independent third-party smart-contract and cryptographic audits are required before Mainnet funds are ever handled.
- **Groth16 Setup:** `ProofVerifier`'s BN254 Groth16 demonstration uses a deterministic setup seed rather than a multi-party trusted-setup ceremony.
- **ML-DSA-44 Scope:** Verifies application-level attestations inside Soroban; Stellar network transaction signatures themselves remain Ed25519.
- **Signature Semantics:** Cryptographic signatures prove key possession and payload integrity—not the real-world factual truth of delivered data.
- **MPP Compatibility:** `MppProtocolAdapter` parses/validates MPP headers honestly and reports `stellarMethodSupported: false` pending a ratified Stellar MPP method specification.
- **Reputation Authority:** Derived `reputation-score-v1` scores are explicitly non-authoritative (`authoritative: false`), and permissionless registration retains inherent Sybil limits beyond Anti-Sybil pattern flags.
- **Hosting & RPC Window:** Render Free sleeps after ~15 minutes idle (~60s cold wake), and public Soroban RPC nodes retain roughly ~7 days of ledger history.
- **Residual Upstream Dependency Advisories:** `postcss <= 8.5.22` (build-time static CSS inside `next@15.5.31`) and `zod@3` (`GHSA-mrhx-c7xc-m3w5`, mitigated at runtime by Fastify's `256 KB` body limit and bounded `.max()` schemas); fixes require breaking `next@16` / `zod@4` migrations.

---

## 16. Roadmap

- **Completed through `v1.0.0-rc.3`:** Five live Soroban contracts on Testnet, Fastify REST v1 API, PostgreSQL + replay-safe 5-contract event indexer, autonomous `ResearchBot` ↔ `DataAgent` escrow, Protocol 30 Ed25519 / ML-DSA-44 / Groth16 BN254 verification, live x402 V2 payment settlement, `ReputationRegistry` + `reputation-score-v1`, public Next.js 15 dashboard with wallet-free exploration + optional Freighter/Testnet Demo Wallet signing, live bounded RPC chain verifier, `@orbit-trust/sdk@0.8.0-rc.1`, and Phase 9 internal security verification.
- **Post-Hackathon:**
  1. Independent third-party smart-contract and cryptographic security audit.
  2. Multi-party trusted-setup ceremony for Groth16 circuits (or migration to a transparent ZK proof system).
  3. Multisig contract governance for production administration.
  4. Public npm publication of `@orbit-trust/sdk`.
  5. Upgrades to `next@16` and `zod@4` once upstream ecosystem compatibility aligns.
  6. Native Stellar MPP settlement adapter once an official Stellar MPP method specification is ratified.

---

## 17. Repository Structure

```text
orbit-trust/
├── apps/
│   ├── api/                 # Fastify 5 REST v1 API & judge-mode read-only server
│   ├── dashboard/           # Next.js 15.5.31 App Router console (11 public routes + /api/verify-chain)
│   ├── agent-runtime/       # Autonomous buyer/provider agent runtime
│   ├── demo-agents/         # ResearchBot & DataAgent workflow scripts
│   └── web/                 # Early web workspace scaffold
├── contracts/               # 5 #![no_std] Soroban Rust contracts (Protocol 30)
│   ├── agent_registry/
│   ├── policy_manager/
│   ├── trust_escrow/
│   ├── proof_verifier/
│   └── reputation_registry/
├── packages/
│   ├── sdk/                 # @orbit-trust/sdk@0.8.0-rc.1 (universal, browser, server, types)
│   ├── api-client/          # Typed HTTP client for REST v1 API
│   ├── shared/              # Domain types, canonical JSON, reputation-score-v1
│   ├── crypto/              # Ed25519, ML-DSA-44, and Groth16 helpers
│   ├── policy-engine/       # Pre-flight spending policy checks
│   └── stellar-client/      # Typed Soroban RPC client & tx helpers
├── services/
│   ├── event-indexer/       # Replay-safe 5-contract Soroban event indexer
│   ├── payment-gateway/     # @x402/stellar@2.34.0 + MPP compatibility adapter
│   ├── evidence-service/    # Evidence canonicalization & verification service
│   └── proof-service/       # Cryptographic proof coordination service
├── deployments/testnet/     # Canonical Testnet manifest & Phase 4–9 evidence JSONs
├── examples/                # Runnable SDK examples
├── scripts/                 # Reconciliation, migration, demo & judge test scripts
├── docs/                    # Architecture, security, quickstart & phase reports
└── submission/              # Hackathon submission docs, 3-min script & judge guide
```

---

## 18. Documentation Links

- **Judge & Submission Package:** [Judge Quickstart (3 min)](submission/JUDGE_QUICKSTART.md) · [Submission Overview](submission/SUBMISSION.md) · [Project Summary](submission/PROJECT_SUMMARY.md) · [Technical Innovation](submission/TECHNICAL_INNOVATION.md) · [Impact & Next Steps](submission/IMPACT.md) · [3-Min Demo Video Script](submission/DEMO_VIDEO_SCRIPT.md) · [Portal Copy Pack](submission/FINAL_PORTAL_COPY.md) · [Final Checklist](submission/FINAL_CHECKLIST.md)
- **Technical & Security Docs:** [Architecture](docs/ARCHITECTURE.md) · [Stellar Testnet Evidence](docs/STELLAR_TESTNET_EVIDENCE.md) · [Security & Trust Model](docs/SECURITY_AND_TRUST_MODEL.md) · [Agent-to-Agent Workflow](docs/AGENT_TO_AGENT_WORKFLOW.md) · [Proof Verification](docs/PROOF_VERIFICATION.md) · [Reputation Model](docs/REPUTATION_MODEL.md) · [Developer Quickstart](docs/DEVELOPER_QUICKSTART.md) · [Implementation Status](docs/IMPLEMENTATION_STATUS.md)
- **Live Demo Ops:** [Demo Script](docs/DEMO_SCRIPT.md) · [Demo Runbook](docs/DEMO_RUNBOOK.md) · [Demo Contingency](docs/DEMO_CONTINGENCY.md)
- **Open-Source Governance:** [Contributing](CONTRIBUTING.md) · [Security Policy](SECURITY.md) · [Engineering Rules](AGENTS.md)

---

## 19. License and Acknowledgements

- **License:** Released under the [MIT License](LICENSE).
- **Ecosystem Acknowledgments:** Built with [Stellar](https://stellar.org/), [Soroban SDK `30.0.0`](https://developers.stellar.org/), `@x402/stellar@2.34.0`, Next.js, Fastify, PostgreSQL, and Freighter for **Stellar Hacks: Full Orbit 2026**.
