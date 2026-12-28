# ORBIT TRUST — Stellar Hacks: Full Orbit 2026 Submission

**Project Name:** ORBIT TRUST
**Tagline:** Trust Every Agent. Verify Every Action. Settle Every Promise.
**Network:** Stellar Testnet (`Protocol 30` — `Test SDF Network ; September 2015`)
**Published Release Candidate:** [`v1.0.0-rc.3`](https://github.com/itzsoftwaredevops-sys/orbit-trust/releases/tag/v1.0.0-rc.3) (`e59581889dddf90c589ab1e15d91fbdad47355bf`)
**License:** [MIT](../LICENSE)

## Official Links

| Resource | URL |
| :--- | :--- |
| **Live Application** | [https://orbit-trust.xyz](https://orbit-trust.xyz) |
| **Interactive 7-Stage Walkthrough** | [https://orbit-trust.xyz/#agent-walkthrough](https://orbit-trust.xyz/#agent-walkthrough) |
| **Live On-Chain Verifier** | [https://orbit-trust.xyz/#live-verifier](https://orbit-trust.xyz/#live-verifier) |
| **Developer Portal** | [https://orbit-trust.xyz/developers](https://orbit-trust.xyz/developers) |
| **Public Read-Only API** | `https://api.orbit-trust.xyz/api/v1` · [Readiness](https://api.orbit-trust.xyz/ready) |
| **GitHub Repository** | [https://github.com/itzsoftwaredevops-sys/orbit-trust](https://github.com/itzsoftwaredevops-sys/orbit-trust) |
| **Release Candidate (`v1.0.0-rc.3`)** | [https://github.com/itzsoftwaredevops-sys/orbit-trust/releases/tag/v1.0.0-rc.3](https://github.com/itzsoftwaredevops-sys/orbit-trust/releases/tag/v1.0.0-rc.3) |
| **Merged PR #1** | [https://github.com/itzsoftwaredevops-sys/orbit-trust/pull/1](https://github.com/itzsoftwaredevops-sys/orbit-trust/pull/1) |
| **Green Main CI Run** | [https://github.com/itzsoftwaredevops-sys/orbit-trust/actions/runs/52302490524](https://github.com/itzsoftwaredevops-sys/orbit-trust/actions/runs/52302490524) |
| **Judge Quickstart (3 min)** | [submission/JUDGE_QUICKSTART.md](JUDGE_QUICKSTART.md) |
| **Demo Video URL** | *Not yet published (script ready in [DEMO_VIDEO_SCRIPT.md](DEMO_VIDEO_SCRIPT.md))* |

## Elevator Pitch

ORBIT TRUST gives autonomous AI agents verifiable on-chain identity, enforceable spending policies, conditional escrow, native Protocol 30 cryptographic verification, x402 V2 HTTP payments, and explainable reputation on Stellar and Soroban.

## Short Description

ORBIT TRUST is programmable trust and financial coordination infrastructure for autonomous AI agents on Stellar Testnet. Five live `#![no_std]` Soroban contracts enforce identity, spending limits, escrow custody, Ed25519/ML-DSA-44/Groth16 proof checks, and immutable reputation facts—paired with `@x402/stellar` payments, live RPC verification, a TypeScript SDK, and a wallet-free public dashboard.

## Detailed Project Description

### Problem Statement
As autonomous AI agents begin buying datasets, invoking paid APIs, and hiring specialist agents, existing infrastructure forces two unsafe defaults: handing an agent an unrestricted private key (no enforced per-transaction cap, cumulative budget, or counterparty allowlist) or trusting opaque centralized API keys and mutable backend databases that cannot prove authorization, delivery integrity, or real settled value.

### Proposed Solution
ORBIT TRUST separates **authoritative on-chain enforcement** from **off-chain coordination and indexing**:
1. **`AgentRegistry`** establishes unique 32-byte agent identities, owner verification, key rotation, suspension, and permanent revocation.
2. **`PolicyManager`** enforces delegated per-transaction caps, cumulative budgets, asset/counterparty allowlists, reservations, and expiry on-chain.
3. **`TrustEscrow`** custodies funds across `CREATED → FUNDED → IN_PROGRESS → EVIDENCE_SUBMITTED → APPROVED → SETTLED` (plus `DISPUTED`, `REFUNDED`, `CANCELLED`). Providers cannot self-approve, and double settlement reverts on-chain.
4. **`ProofVerifier`** executes native Protocol 30 cryptographic verification for Ed25519, NIST FIPS 204 ML-DSA-44 attestations, and Groth16 BN254 spending-limit ZK proofs.
5. **`ReputationRegistry`** anchors issuer-authorized, source-deduplicated immutable records on-chain, feeding an explicitly non-authoritative (`authoritative: false`) `reputation-score-v1` engine with sample-size confidence dampening and Anti-Sybil pattern flags.

### Target Users & Practical Use Cases
- **AI Agent Builders:** Delegate bounded Testnet/on-chain budgets to autonomous bots without exposing treasury keys.
- **Data & API Providers:** Monetize endpoints via HTTP `402` (`@x402/stellar@2.34.0`) or conditional Soroban escrow with cryptographic delivery commitments.
- **Agent Marketplaces & Enterprises:** Screen counterparties using independently verifiable on-chain completion, settlement, and dispute history instead of self-reported ratings.

### Technical Architecture & Hosting Model
- **Five Deployed Soroban Contracts (Rust, `#![no_std]`, `wasm32v1-none`, Protocol 30):** Full IDs in [docs/STELLAR_TESTNET_EVIDENCE.md](../docs/STELLAR_TESTNET_EVIDENCE.md) and [deployments/testnet/deployment-manifest.json](../deployments/testnet/deployment-manifest.json).
- **Public Judge Dashboard (`https://orbit-trust.xyz`, Vercel Hobby):** Next.js `15.5.31` App Router with 11 public routes (`/`, `/agents`, `/policies`, `/agreements`, `/payments`, `/proofs`, `/reputation`, `/defi`, `/transactions`, `/developers`, `/settings`), `/login` (redirects to `/` in judge mode), `/api/verify-chain`, and optional client-signed Freighter / Testnet Demo Wallet workflows.
- **Read-Only Judge API (`https://api.orbit-trust.xyz/api/v1`, Render Free):** Fastify 5 + isolated Neon PostgreSQL snapshot (`orbit_judge_reader`, dated `2026-12-16`). Auth, paid, and mutating routes intentionally return `404 JUDGE_READ_ONLY`. No signing secrets exist on the server.
- **Live Chain Verifier (`/api/verify-chain`):** Direct Stellar Testnet RPC checks covering 6-condition network health/identity, contract-state reads, bounded `10,000`-ledger discovery using exclusive `endLedger` (`chunkEnd + 1`), transaction-to-event ledger correlation, and `ARCHIVED_OUTSIDE_RPC_WINDOW` classification.
- **Developer SDK (`@orbit-trust/sdk@0.8.0-rc.1`):** Typed ESM workspace package with universal, `/browser`, `/server`, and `/types` entry points (not yet published on public npm).

### Why Stellar & Why Soroban
- **~5-second deterministic finality & low fees:** Viable for autonomous `0.5 XLM` HTTP `402` micro-payments and `1.0 XLM` conditional escrows.
- **SEP-41 native asset standard:** Clean escrow and payment settlement against Testnet XLM SAC (`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`).
- **Native Protocol 30 cryptographic host functions:** `ed25519_verify`, `ml_dsa_44_verify`, and `bn254().pairing_check` execute directly inside Soroban.
- **Official x402 V2 support:** Integrates `@x402/core@2.34.0` and `@x402/stellar@2.34.0` with Soroban authorization entries.
- **Fail-closed `require_auth()`:** Every financial transition is enforced by the ledger, not a backend database.

### Demonstrated Functionality & Historical vs. Live Evidence
- **Historical Flagship Evidence (`2026-12-16`, `deployments/testnet/`):** `47` indexed contract events (`0` duplicates on replay), `3` confirmed reputation records, `1.0 XLM` escrow release (Ledger `6278648`), `0.5 XLM` x402 V2 settlement (Ledger `6279526`, HTTP `409` replay rejection), plus Ed25519 (`6279249`), ML-DSA-44 (`6279251`), and Groth16 BN254 (`6279253`) on-chain verifications (`1.5 XLM` historical settlement total).
- **Live Verification (`https://orbit-trust.xyz/#live-verifier`):** Queries live Stellar Testnet RPC on demand; rolling RPC discovery counts are time-windowed observations and not permanent totals.
- **Test & Assurance Suite:** `38` Rust tests (+ `700`-case deterministic property fuzzing), `46` judge/verifier tests (`10` judge-mode + `36` Phase 14.5), `4` SDK tests, `19` TS unit tests (`2` DB-backed skipped when local DB absent), green CI on `e595818`.

### Security Model & Honest Limitations
- Phase 9 achieved **internal** verification verdict `B — CONDITIONALLY PASSED` (not a third-party external audit or formal verification).
- **Stellar Testnet only**; Groth16 uses a deterministic demo setup seed (not an MPC ceremony); ML-DSA-44 verifies contract-level attestations (network tx signatures remain Ed25519); signatures prove key possession/integrity rather than real-world factual truth.
- `MppProtocolAdapter` honestly reports `stellarMethodSupported: false` pending a ratified Stellar MPP spec.
- `reputation-score-v1` is explicitly non-authoritative (`authoritative: false`).
- Render Free sleeps after ~15m idle (~60s wake); public Soroban RPC retains ~7 days of history (`ARCHIVED_OUTSIDE_RPC_WINDOW` for older ledgers).
- Residual upstream advisories: `postcss <= 8.5.22` (build-time static CSS in `next@15.5.31`) and `zod@3` (`GHSA-mrhx-c7xc-m3w5`, mitigated by Fastify's `256 KB` body limit and bounded schemas).

### Future Development (Post-Hackathon)
1. Independent third-party smart-contract and cryptographic audit.
2. Multi-party trusted-setup ceremony for Groth16 circuits (or transparent ZK migration).
3. Multisig contract governance for Mainnet readiness.
4. Public npm release of `@orbit-trust/sdk`.
5. `next@16` and `zod@4` upgrades once upstream compatibility aligns.
6. Native Stellar MPP settlement adapter once an official Stellar MPP method spec is ratified.

## Verified Hackathon Requirements & Sources

| Requirement (Stellar Hacks: Full Orbit 2026) | Status | Source |
| :--- | :--- | :--- |
| Open-innovation build on Stellar (Dec 14–29, 2026; `$10,000` XLM prize pool, Top 10) | Verified scope | DoraHacks / SDF public event listing (referenced via search) |
| Public open-source repository | Ready (`MIT` license) | [GitHub Repo](https://github.com/itzsoftwaredevops-sys/orbit-trust) |
| Clear README: purpose, target audience, setup without secrets, honest disclosures | Ready | [README.md](../README.md) |
| Live Stellar Testnet/Mainnet deployment with verifiable contract IDs & tx hashes | Ready (5 Testnet contracts + archived & live evidence) | [STELLAR_TESTNET_EVIDENCE.md](../docs/STELLAR_TESTNET_EVIDENCE.md) |
| Exact portal character limits per text field | Not publicly published | Covered via adaptable copy lengths in [FINAL_PORTAL_COPY.md](FINAL_PORTAL_COPY.md) |
