# ORBIT TRUST

**Trust Every Agent. Verify Every Action. Settle Every Promise.**

ORBIT TRUST is a decentralized trust and financial coordination protocol for autonomous AI agents built on **Stellar Testnet** and **Soroban (Rust)** smart contracts.

> **Current Build Phase:** Phase 7 — `ReputationRegistry`, Verifiable Agent History, Trust Scoring & Reputation Integrity (**Completed & Exit-Gate Passed — `v0.7.0-rc.1`**).
> All **5 Soroban smart contracts** (`AgentRegistry`, `PolicyManager`, `TrustEscrow`, `ProofVerifier`, `ReputationRegistry`) are now deployed and live-verified on **Stellar Testnet (Protocol 30)** with replay-safe event indexing, deterministic `reputation-score-v1` scoring, and Anti-Sybil controls. Full Next.js dashboard polish and hackathon packaging are scheduled for Phases 8–10. See [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) and [docs/PHASE_7_CLOSURE_REPORT.md](docs/PHASE_7_CLOSURE_REPORT.md).

## Problem & Vision

Autonomous AI agents increasingly negotiate services, call paid APIs, and execute tasks on behalf of humans and organizations—yet lack verifiable on-chain identity, enforceable spending boundaries, conditional escrow settlement, and tamper-resistant performance records.

ORBIT TRUST provides the trust and financial infrastructure that allows autonomous AI agents to transact with enforceable permissions and verifiable outcomes:

1. **Verifiable Agent Identity** (`AgentRegistry`)
2. **Delegated Spending Policies** (`PolicyManager`)
3. **Conditional Escrow Settlement** (`TrustEscrow`)
4. **Cryptographic & ZK Verification** (`ProofVerifier`)
5. **On-Chain Reputation** (`ReputationRegistry`)
6. **Agentic Payment Adapter** (Stellar assets, x402 integration, modular MPP extension)

## Architecture

ORBIT TRUST is structured as a modular **TypeScript (npm workspaces) + Rust (Cargo workspace)** monorepo:

- `contracts/` — Five Soroban Rust smart contracts (`agent_registry`, `policy_manager`, `trust_escrow`, `proof_verifier`, `reputation_registry`).
- `packages/` — Shared TypeScript libraries (`shared`, `crypto`, `stellar-client`, `policy-engine`, `api-client`, `sdk`).
- `services/` — Modular backend services (`event-indexer`, `evidence-service`, `proof-service`, `payment-gateway`).
- `apps/` — Deployable applications (`api`, `web`, `agent-runtime`, `demo-agents`).
- `docs/` — Architecture, contract specifications, security model, ADRs, and demo evidence.
- `tests/` — Unit, integration, end-to-end, security, and invariant test suites.

See:
- [System Architecture](docs/architecture/SYSTEM_ARCHITECTURE.md)
- [Contract Architecture](docs/architecture/CONTRACT_ARCHITECTURE.md)
- [Data Flow](docs/architecture/DATA_FLOW.md)
- [Architecture Decision Records](docs/decisions/ARCHITECTURE_DECISIONS.md)

## Verified Toolchain & Network Baseline

| Component | Verified Version / Value |
| :--- | :--- |
| Network | Stellar Testnet (`Test SDF Network ; September 2015`) |
| Soroban RPC | `https://soroban-testnet.stellar.org` |
| Protocol Version | `30` |
| Rust / Cargo | `1.99.1` (`wasm32v1-none` target) |
| `soroban-sdk` | `30.0.0` |
| Stellar CLI | `30.0.1` (`stellar-xdr 30.0.0`) |
| Node.js / npm | `24.19.0` / `11.17.0` |
| `@stellar/stellar-sdk` (target) | `17.4.0` |

## Contract IDs (Stellar Testnet)

Deployed & verified on **Stellar Testnet** (Protocol `30`). See [deployments/testnet/deployment-manifest.json](deployments/testnet/deployment-manifest.json) and [docs/demo/TESTNET_EVIDENCE.md](docs/demo/TESTNET_EVIDENCE.md).

| Contract | Testnet Contract ID | Status |
| :--- | :--- | :--- |
| `AgentRegistry` | `CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP` | **Deployed & Live-Verified (Phase 2)** |
| `PolicyManager` | `CBC2XWMXXM4SGH35NDUAM6DO2NEB6KJPSYWJF3HZVINHHXHWWBSMJYR7` | **Deployed & Live-Verified (Phase 2)** |
| `TrustEscrow` | `CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX` | **Deployed & Live-Verified (Phase 2)** |
| `ProofVerifier` | `CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV` | **Deployed & Live-Verified (Phase 5: Ed25519, ML-DSA-44, Groth16 BN254)** |
| `ReputationRegistry` | `CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5` | **Deployed & Live-Verified (Phase 7)** |

## Local Setup

### Prerequisites

- Node.js `>= 20` (tested on `v24.19.0`) and npm `>= 10`
- Rust toolchain with `wasm32v1-none` target (`rustup target add wasm32v1-none`)
- Stellar CLI (`stellar`)
- PostgreSQL 16 (via Docker Compose or local installation; required starting in Phase 3)

### Install & Build

```bash
# 1. Copy environment template
cp .env.example .env

# 2. Install TypeScript workspace dependencies
npm install

# 3. Verify Stellar Testnet RPC connectivity
npm run check:testnet

# 4. Build TypeScript packages and Soroban Wasm contracts
npm run build

# 5. Run workspace unit tests (TypeScript + Rust)
npm test
```

## Known Limitations (as of Phase 7 — `v0.7.0-rc.1`)

- MPP (`MppProtocolAdapter`) implements authentic challenge/credential parsing and validation, but `stellarMethodSupported` is `false` until a ratified Stellar MPP payment method specification is published; live Stellar HTTP payments execute over official `@x402/stellar@2.34.0` (x402 V2).
- `apps/web` is a lightweight dark-first operational console; the full Next.js dashboard and TypeScript SDK polish are scheduled for Phase 8.
- Reputation scores (`reputation-score-v1`) are deterministic off-chain metrics derived from on-chain `ReputationRegistry` records and are not an objective guarantee of future agent behavior.
- All deployments and settlements are strictly **Stellar Testnet** (`Protocol 30`) only; Mainnet is disabled by default.

## Security & Contributing

- Security policy and disclosure process: [SECURITY.md](SECURITY.md)
- Contribution guidelines: [CONTRIBUTING.md](CONTRIBUTING.md)
- Agent & engineering guidelines: [AGENTS.md](AGENTS.md)
- License: [MIT](LICENSE)
