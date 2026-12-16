# Release Notes — ORBIT TRUST `v0.5.0-rc.1` (Phase 5 Advanced Cryptographic Verification)

**Date:** 2026-12-16
**Tag:** `v0.5.0-rc.1` (local annotated tag — not pushed or published to GitHub)
**Phase 4 Baseline:** `28b28652e2cefc43dfd0fe886bc6a8bdb8c640f9` (`v0.4.0-rc.1`)

## Highlights

- **Soroban `ProofVerifier` Contract (`contracts/proof_verifier`, 13,685 bytes Wasm, 12 exports):**
  - Deployed to Stellar Testnet at `CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV` (WASM SHA-256 `abd1345688a1cf2181aa4465e36229006753e2b58592c1302ec87934083a3a22`).
  - **Native On-Chain Ed25519 Verification** (`env.crypto().ed25519_verify`) — confirmed live on ledger `6279249`.
  - **Native On-Chain NIST FIPS 204 ML-DSA-44 Post-Quantum Verification** (`env.crypto().ml_dsa_44_verify`, 1312B PK, 2420B sig) — confirmed live on ledger `6279251`.
  - **Native On-Chain Groth16 BN254 Zero-Knowledge Proof Verification** (`env.crypto().bn254().{g1_msm, g1_add, pairing_check}`) for `SpendingLimitCircuit` (`0 <= txAmount <= hidden spendingLimit`) — confirmed live on ledger `6279253`.
- **API & Web Console:** Added `GET /api/v1/crypto/capabilities`, `GET /api/v1/crypto/proof-verifier/evidence`, and the Advanced Cryptography workspace in `apps/web`.
- **Phase 2 Contracts Preserved:** `AgentRegistry`, `PolicyManager`, and `TrustEscrow` remain untouched and un-redeployed.
