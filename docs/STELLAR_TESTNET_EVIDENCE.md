# ORBIT TRUST — Live Stellar Testnet Evidence

All contract addresses and transaction hashes below are recorded in [deployments/testnet/deployment-manifest.json](../deployments/testnet/deployment-manifest.json) and independently reconciled via live Soroban RPC (`https://soroban-testnet.stellar.org`, Protocol `30`) in [deployments/testnet/phase9-reconciliation-evidence.json](../deployments/testnet/phase9-reconciliation-evidence.json).

## 1. Deployed Soroban Contracts (5 / 5 Live & RPC-Verified)

| Contract | Contract ID | WASM SHA-256 | Deploy Ledger | Explorer |
| :--- | :--- | :--- | :--- | :--- |
| `AgentRegistry` | `CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP` | `5bad017d205ceb12de1f47ced0af269f966310ddd83519fb7ce8d65998450b80` | `6276796` | [View](https://stellar.expert/explorer/testnet/contract/CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP) |
| `PolicyManager` | `CBC2XWMXXM4SGH35NDUAM6DO2NEB6KJPSYWJF3HZVINHHXHWWBSMJYR7` | `94cd80f6acb96d6e53e8cc8f3d574fc7d1ac3fd4c4b5786a638c8595cedc720d` | `6276809` | [View](https://stellar.expert/explorer/testnet/contract/CBC2XWMXXM4SGH35NDUAM6DO2NEB6KJPSYWJF3HZVINHHXHWWBSMJYR7) |
| `TrustEscrow` | `CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX` | `0f34057deea3f33333e48262aa44a7e4767e8221f1b1f59f4567cd0351e22315` | `6276814` | [View](https://stellar.expert/explorer/testnet/contract/CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX) |
| `ProofVerifier` | `CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV` | `abd1345688a1cf2181aa4465e36229006753e2b58592c1302ec87934083a3a22` | `6279245` | [View](https://stellar.expert/explorer/testnet/contract/CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV) |
| `ReputationRegistry` | `CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5` | `897439f8ebba3ffd7e72882b32539b9e17a1575cc3ff2c45e27371dae85b7bc4` | `6279973` | [View](https://stellar.expert/explorer/testnet/contract/CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5) |

Testnet Native XLM SAC Asset Contract: `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` (7 decimals).

## 2. Flagship ResearchBot → DataAgent Escrow Workflow (Phase 4)

Source: [deployments/testnet/phase4-demo-evidence.json](../deployments/testnet/phase4-demo-evidence.json)

| Step | Action | Transaction Hash | Ledger |
| :--- | :--- | :--- | :--- |
| 1 | Register `ResearchBot` (Buyer) | `0eb0f836692fc3c5b94b44b018d100b4c2d2ac0cd674e3ba6805334a35387299` | `6278637` |
| 2 | Register `DataAgent` (Provider) | `198af333118ecf1ba812b0ba08c71df650beb5c5bcf589bff064ea2999506f63` | `6278638` |
| 3 | Create Buyer Spending Policy (`2 XLM/tx`, `5 XLM` cap) | `eaf36626f5612c870912d189f3c71d09455a40d1b633958ef803ee8bb2023028` | `6278639` |
| 4 | Authorize Spend (`PolicyManager`) | `4a8e31b5904fce9fb2dd32c72d3077194acf3c86daa4d3265128b6b8fac67065` | `6278641` |
| 5 | Create Agreement (`TrustEscrow`, `1.0 XLM`) | `2182fee43112ca472ff4a78336ba9d146e84c7845873b95ee9e9740319dbcaa2` | `6278642` |
| 6 | Fund Escrow (`1.0 XLM`) | `d5358961cddc5ada74a5efb50ed1f070de5b7d3769f03a3df60090d5e322a54b` | `6278643` |
| 7 | Start Execution (`DataAgent`) | `70b487f06e7b4a65b25cbd2e9f2ed9a15be06231647aa45576c083b3886f0359` | `6278644` |
| 8 | Submit Signed Ed25519 Evidence Commitment | `9da7ec3ae3e73853753ab469dce17af9248ae975977964344456052b16aada86` | `6278645` |
| 9 | Buyer Approval (`ResearchBot`) | `780642de6f673014c28c1a77446739efffc1dfdaa6ff3f4365245361563c3c74` | `6278646` |
| 10 | Release Payment (`1.0 XLM` Settled — RPC-Reconciled in Phase 9) | `5fdc7bdcf9e8bae118abe8e1821f4daa37a1cda8892db8d2ab067d7190f02b24` | `6278648` |
| 11 | Record Spend (`PolicyManager`) | `7b73ef909ca15271bbd80349f76691faad5e18b7110b0e4816996a779393a558` | `6278649` |

## 3. Cryptography, x402 V2 Payments & Reputation Evidence (Phases 5–7)

| Milestone | Transaction Hash | Ledger | Source Artifact |
| :--- | :--- | :--- | :--- |
| On-Chain Ed25519 Verification | `0052f51c4fb60f6be4e0a805ef22cc9ff2e22a92a55e8249d35b1bd83431557a` | `6279251` | [proof-verifier-evidence.json](../deployments/testnet/proof-verifier-evidence.json) |
| On-Chain ML-DSA-44 (NIST FIPS 204) | `48698a7ec6a5f088bb23d8115f63cf4a216a70d8d811e027849048f77e16d520` | `6279253` | [proof-verifier-evidence.json](../deployments/testnet/proof-verifier-evidence.json) |
| On-Chain Groth16 BN254 ZK Proof | `b806e16ab59f87c9aa022923d13726c8f32d123a6f74383287228540f40f9216` | `6279256` | [proof-verifier-evidence.json](../deployments/testnet/proof-verifier-evidence.json) |
| Live x402 V2 Payment (`0.5 XLM`, `rcpt_32c8d186...`) | `238d97d6a7b75064b3575d4a13d12c8d57d0dc915365dededd141e00c51840aa` | `6279526` | [phase6-payment-evidence.json](../deployments/testnet/phase6-payment-evidence.json) |
| Reputation Completion Record (`1.0 XLM`) | `e9d6657efd192a7c276fcf1b9fbe5675fd3709e1c1a86b2271e4729d63e6c57d` | `6279977` | [phase7-reputation-evidence.json](../deployments/testnet/phase7-reputation-evidence.json) |
| Reputation x402 Settlement Record (`0.5 XLM`) | `224dbb7f36b1bd31ee3a7fbcda1ac594e3cafdd8d185de4457c8f5c38f76d0c4` | `6279978` | [phase7-reputation-evidence.json](../deployments/testnet/phase7-reputation-evidence.json) |
| Reputation Dispute Resolution (`ResolvedForProvider`) | `c39db8a22aac278a7882ac650c92ea1cbb304add3b096bb20feb85ec6c7726b1` | `6279979` | [phase7-reputation-evidence.json](../deployments/testnet/phase7-reputation-evidence.json) |

## 4. Independent Judge Verification Command

```powershell
node scripts/verify-phase9-testnet-reconciliation.mjs
```
