# ORBIT TRUST — Live Stellar Testnet Evidence Registry (Phase 2)

**Network:** Stellar Testnet (`Test SDF Network ; September 2015`, Protocol `30`)
**RPC Endpoint:** `https://soroban-testnet.stellar.org`
**Native XLM SAC:** `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`
**Machine-Readable Manifests:**
- `deployments/testnet/deployment-manifest.json`
- `deployments/testnet/integration-evidence.json`

---

## 1. Deployed & Verified Soroban Contract Registry

| Contract | Testnet Contract ID | WASM SHA-256 | Deploy TX (Ledger) | Init TX (Ledger) | Explorer |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `AgentRegistry` | `CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP` | `5bad017d...450b80` | `8c6e1246...bf0d3bc1` (`6276796`) | `a91a757f...48fe9862` (`6276806`) | https://stellar.expert/explorer/testnet/contract/CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP |
| `PolicyManager` | `CBC2XWMXXM4SGH35NDUAM6DO2NEB6KJPSYWJF3HZVINHHXHWWBSMJYR7` | `94cd80f6...edc720d` | `55323576...f18f3640` (`6276809`) | `84005f9c...68d989a` (`6276810`) | https://stellar.expert/explorer/testnet/contract/CBC2XWMXXM4SGH35NDUAM6DO2NEB6KJPSYWJF3HZVINHHXHWWBSMJYR7 |
| `TrustEscrow` | `CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX` | `0f34057d...51e22315` | `d2049c8a...e91d079d` (`6276814`) | `bd708ffa...2f41166f` (`6276815`) | https://stellar.expert/explorer/testnet/contract/CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX |

**Cross-Contract Spender Wiring:**
- `PolicyManager.set_authorized_spender(TrustEscrow, true)`: `30ee9ff6b17c22f44625967aeed7e85a787c0473afb4d5dc8ef244db27b248f0` (ledger `6276816`, `SUCCESS`)

---

## 2. Key Live Testnet Integration Transactions (23 Confirmed + 4 Rejections + 23 Events)

All 23 transaction hashes are stored in full in `deployments/testnet/integration-evidence.json` and independently verified via Soroban RPC `getTransaction` (`status == SUCCESS`):

| Workflow | Step | Transaction Hash | Ledger |
| :--- | :--- | :--- | :--- |
| `AgentRegistry` | Register buyer agent | `6cfc09322c584abc445c85b076e8634615038de352b83176907a642361a105c1` | `6276833` |
| `AgentRegistry` | Update buyer metadata | `5405a8659e7f3b927cf1775394ddbbee2fc787e93f9453e86625bfc0338adcb4` | `6276835` |
| `AgentRegistry` | Rotate buyer signing key | `6b6afab27e65e25546d4745e801095d22212369d9ad0fed738df41443f757ec1` | `6276836` |
| `AgentRegistry` | Revoke disposable agent | `77b011921a7463602120fc948d895ccc119bc7bac3cd3b5f1834ca046e81d896` | `6276838` |
| `AgentRegistry` | Register provider agent | `9f1df9aa7a59196d4192b0ad19503fad59211dd72d9a493a8bf58edc8792517e` | `6276839` |
| `PolicyManager` | Create spending policy (1 XLM/tx, 1.5 XLM cap) | `eee8ca25f7d3bc13479d9e70f50d3a70cc1f8bde5f982b8c2098a9452f01273e` | `6276840` |
| `PolicyManager` | Reserve 1 XLM (`authorize_spend`) | `5856f053caf85f7b546912498b681f12c73fde57c20acabbefaf9be5a6e80f48` | `6276841` |
| `PolicyManager` | Commit 1 XLM (`record_spend`) | `fe9b6132596a12a6a3725f170b90e156db4d7f838f5cb9f82a2d86dcdfc70c20` | `6276842` |
| `PolicyManager` | Revoke policy | `dc37268fc50007f9c5e7d10eb95978729b57130525eba5929902540391224a10` | `6276843` |
| `TrustEscrow` | Happy path — submit evidence | `ff023f91712789159e0f859682cebbcc10b4ef571d1d7af7d22b8f830722a78a` | `6276847` |
| `TrustEscrow` | Happy path — buyer approve delivery | `bbb82cf8e2b6f207b0ca3826171d703f7d3b98fd960e5b7594728c5bcc024f59` | `6276848` |
| `TrustEscrow` | Happy path — settle 1 XLM to provider | `2b4210e25499545a9741cf891976d77cf5e0aca2ac547e804d38f04f49ae5297` | `6276849` |
| `TrustEscrow` | Dispute path — raise dispute (0.5 XLM) | `89beda41f69d0f14973e20f0b9e4f59d3521405e6538be2167b0c1e9ddfff7c6` | `6276852` |
| `TrustEscrow` | Dispute path — arbitrator 0.2/0.3 XLM split | `ddfeef27f1f4b9e415de34de73cf81648a398de651e245078df14a2c93f32cd2` | `6276854` |
| `TrustEscrow` | Timeout refund — post-deadline 0.2 XLM refund | `917892ccd265dd62a1a17a259c8001aa17dede1113eb3e97f7f2acfc1550e37b` | `6276862` |

**Expected Negative Rejections Verified on Live Testnet RPC (4/4):**
1. `AgentRegistry.reactivate_agent` on revoked agent -> rejected (`SIMULATION_FAILED`)
2. `PolicyManager.authorize_spend` exceeding cumulative quota -> rejected (`SIMULATION_FAILED`)
3. `PolicyManager.check_policy` on revoked policy -> rejected (`SIMULATION_FAILED`)
4. `TrustEscrow.release_payment` double settlement -> rejected (`SIMULATION_FAILED`)

**Authoritative Contract Events Retrieved via Soroban RPC `getEvents`:**
- `AgentRegistry`: `6` events
- `PolicyManager`: `4` events
- `TrustEscrow`: `13` events
