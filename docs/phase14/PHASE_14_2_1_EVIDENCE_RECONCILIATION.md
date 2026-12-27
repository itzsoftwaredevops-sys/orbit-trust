# ORBIT TRUST — Phase 14.2.1 Evidence Reconciliation

- **Date:** `2026-12-28`
- **Branch:** `feat/phase-14-judge-hosting`
- **Phase 14.1 Checkpoint SHA:** `618afdc50d011bd6a2e78a3290fbe775e610f91e`
- **Original Exported Snapshot SHA-256 (preserved untouched):** `f2b01ec734377fe84d570a9ea3ec6ca0f56aafeb6734a04196430aacf7a46e9e` (`49,361` bytes)

## 1. Authoritative Evidence Sources Inspected

All seven JSON evidence files under `deployments/testnet/` were cross-checked offline in `scripts/judge/hardening.test.mjs` and reconciled read-only against the local PostgreSQL 19 cluster (`orbit_trust`, port `5433`):

1. `deployments/testnet/deployment-manifest.json`
2. `deployments/testnet/integration-evidence.json`
3. `deployments/testnet/phase4-demo-evidence.json`
4. `deployments/testnet/proof-verifier-evidence.json`
5. `deployments/testnet/phase6-payment-evidence.json`
6. `deployments/testnet/phase7-reputation-evidence.json`
7. `deployments/testnet/phase9-reconciliation-evidence.json`

## 2. Verified On-Chain Reconciliation Matrix

| Domain | Identifier / Value | Ledger | Transaction / Source | Local DB Status |
|---|---|---|---|---|
| Contracts (`5`) | `AgentRegistry`, `PolicyManager`, `TrustEscrow`, `ProofVerifier`, `ReputationRegistry` | `6276796`–`6279973` | `deployment-manifest.json` | Exact match in `indexer_cursors` (`5` rows, all `OK`) |
| Indexed Events (`47`) | AgentRegistry `8`, PolicyManager `7`, ProofVerifier `4`, ReputationRegistry `9`, TrustEscrow `19` | `6276833`–`6279979` | `phase9-reconciliation-evidence.json` | Exact match in `contract_events` (`47` rows) |
| ResearchBot (`BUYER`) | `fe7a697b050f53f569e5547419ed936783ce4a66daad104e2a769180d546f61a` | `6278637` | `0eb0f836692fc3c5b94b44b018d100b4c2d2ac0cd674e3ba6805334a35387299` | In `phase4-demo-evidence.json` + `contract_events`; absent from API `agents` table |
| DataAgent (`PROVIDER`) | `081ea8e930f815fa380360993555c337359dc19b009dc5735870ce2510f176c2` | `6278638` | `198af333118ecf1ba812b0ba08c71df650beb5c5bcf589bff064ea2999506f63` | In `phase4-demo-evidence.json` + `contract_events`; absent from API `agents` table |
| Phase 4 Policy | `74eabe4b662ae9e3871615c751c1bee3733793cfc9f3744b6a6a6b733caae35a` (`2.0 XLM`/tx, `5.0 XLM` cumulative) | `6278639`, `6278640`, `6278643` | `eaf36626...`, `4a8e31b5...`, `7b73ef90...` | In `phase4-demo-evidence.json` + `contract_events`; absent from API `policies` table |
| Phase 4 Escrow Release | `10,000,000` stroops (`1.0 XLM`), agreement `34df0584...`, Ed25519 hash `4b09a273...` | `6278648` | `5fdc7bdcf9e8bae118abe8e1821f4daa37a1cda8892db8d2ab067d7190f02b24` | In `phase4-demo-evidence.json`, `contract_events` (`payment_released`), and `reputation_records` |
| Phase 5 Ed25519 Proof | ProofVerifier `CCPZY7LE...` | `6279249` | `0052f51c50872ba9084225675c2e8000577b5aa33e299e3b3410ca68f4fd6a6e` | Exact match in `contract_events` (`proof_verified`) |
| Phase 5 ML-DSA-44 Proof | ProofVerifier `CCPZY7LE...` (NIST FIPS 204) | `6279251` | `48698a7e4be402be85ab2230b945297d7d7716ca05abc6aebfd1526890b394f0` | Exact match in `contract_events` (`proof_verified`) |
| Phase 5 Groth16 BN254 | ProofVerifier `CCPZY7LE...` (ZK policy limit) | `6279253` | `b806e16a99ca3e7cffa8b7563e2948ab0de05ca84e6e72e7417078a8ae5811ba` | Exact match in `contract_events` (`proof_verified`) |
| Phase 6 x402 V2 Payment | `5,000,000` stroops (`0.5 XLM`), receipt `rcpt_32c8d1860fb404c57eaf1381e8fc67c9` | `6279526` | `238d97d6a7b75064b3575d4a13d12c8d57d0dc915365dededd141e00c51840aa` | Exact match in `payment_receipts` (`CONFIRMED`); SAC transfer not in `contract_events` (expected) |
| Phase 7 Reputation (`3`) | `15,000,000` stroops total (`10M` escrow + `5M` x402 + `0` dispute resolved for provider) | `6279977`–`6279979` | `e9d6657e...`, `224dbb7f...`, `c39db8a2...` | Exact match in `reputation_records` (`3 CONFIRMED`) and `contract_events` (`9` events) |

## 3. Disclosed Application-Level Discrepancy

The local PostgreSQL application tables contain earlier API development records rather than the Phase 4 demo entities:

- `agents`: `13` rows — all `ACTIVE / PENDING` (not confirmed on-chain).
- `agreements`: `18` rows — all `CREATED` (not funded or settled on-chain).
- `policies`: `13` rows — `3 ACTIVE`, `10 REVOKED`.
- `transactions`: `41` rows — all `AWAITING_SIGNATURE` (`18 create_agreement`, `10 fund_escrow`, `13 register_agent`).

**Resolution (no synthetic DB writes):** Neither the original PostgreSQL database nor the exported snapshot was modified. Instead, `/api/v1/agent-runtime/demo-evidence` was added to the read-only judge allowlist with explicit sanitization (`sanitizePhase4EvidenceForJudge`), and all dashboard routes now present **Verified Historical Stellar Testnet Evidence (2026-12-16)** separately from **Historical API Development Records** and **Pending Unsigned Transaction Intents**.

## 4. Original Snapshot Compatibility

The original snapshot (`orbit-judge-snapshot-testnet.json`, SHA-256 `f2b01ec734377fe84d570a9ea3ec6ca0f56aafeb6734a04196430aacf7a46e9e`) remains **100% compatible** with zero schema changes required. Verified on-chain Phase 4/5/6/7 evidence is served from the checked-in, read-only canonical evidence files in `deployments/testnet/`, and the 9-table snapshot schema was tested end-to-end against an isolated temporary PostgreSQL database (`orbit_judge_isolated_test`, dropped immediately after verification).

## 5. Limitations

- Historical Stellar Testnet explorer links (`2026-12-16`) may expire or return unavailable if SDF performs a Testnet reset.
- Cryptographic signature/proof verification proves the exact mathematical property verified and does not attest to external factual truth.
- `reputation-score-v1` is a deterministic off-chain derived metric (`authoritative: false`).
- Stellar MPP settlement method remains unsupported (`stellarMethodSupported: false`).
