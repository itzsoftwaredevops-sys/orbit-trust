# Release Notes — ORBIT TRUST `v0.2.0-rc.1` (Phase 2 Testnet Integration)

**Date:** 2026-12-16
**Tag:** `v0.2.0-rc.1` (local annotated tag — not pushed or published to GitHub)
**Phase 1 Baseline:** `47e1047d76ebfb8f7ccdaac7adadb64ebe610c41` (`v0.1.0-rc.1`)

## Highlights

- **`@orbit-trust/stellar-client` (`packages/stellar-client`):** Typed Soroban RPC client (`@stellar/stellar-sdk@17.4.0`), centralized Testnet-only configuration with strict Mainnet rejection (`assertTestnetOnly`), secret-redacting structured JSON logger, full transaction engine (`BUILD -> SIMULATE -> SIGN -> SUBMIT -> CONFIRM -> VERIFY`), `FreighterBrowserWalletAdapter` + `KeypairTestnetSigner` wallet abstractions, and independent transaction/event verification helpers.
- **Live Stellar Testnet Deployments (`deployments/testnet/deployment-manifest.json`):**
  - `AgentRegistry`: `CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP`
  - `PolicyManager`: `CBC2XWMXXM4SGH35NDUAM6DO2NEB6KJPSYWJF3HZVINHHXHWWBSMJYR7`
  - `TrustEscrow`: `CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX`
- **Live Stellar Testnet Verification (`deployments/testnet/integration-evidence.json`):**
  - 23 confirmed Testnet transactions across `AgentRegistry`, `PolicyManager`, and `TrustEscrow` (real Testnet XLM SAC custody for settlement, dispute split, and timeout refund).
  - 4 negative/adversarial rejection checks verified against live Testnet RPC.
  - 23 authoritative contract events verified via Soroban RPC `getEvents`.

## Known Limitations

- `ProofVerifier` (Phase 5) and `ReputationRegistry` (Phase 7) remain minimal scaffolds and are not deployed.
- Browser wallet UI connection (`FreighterBrowserWalletAdapter`) is verified at the adapter level in Node (returning `WALLET_UNAVAILABLE` outside browser); interactive browser Freighter signing will be exercised inside `apps/web` in Phase 8.
- Testnet administrator identity (`orbit-deployer`) is a single Testnet keypair stored outside Git; Mainnet deployments would require multisig/governance admin rotation.
