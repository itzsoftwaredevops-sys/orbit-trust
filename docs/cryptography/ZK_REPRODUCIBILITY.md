# ORBIT TRUST — ZK & ML-DSA Reproducibility Guide

## 1. Run All On-Chain Cryptographic Tests & Regenerate Public Vectors

```powershell
# Runs Ed25519, NIST FIPS 204 ML-DSA-44, and Groth16 BN254 R1CS tests + adversarial rejections
$env:ORBIT_EXPORT_VECTORS="1"
cargo test -p proof_verifier
```

This deterministically regenerates `deployments/testnet/phase5-crypto-vectors.json` (public keys, public signatures, public Groth16 VK/proof/public inputs — **zero private keys or secret witnesses**).

## 2. Build Reproducible Soroban WASM Artifact

```powershell
stellar contract build --package proof_verifier
# Expected Wasm SHA-256: abd1345688a1cf2181aa4465e36229006753e2b58592c1302ec87934083a3a22
```

## 3. Independently Verify Live Stellar Testnet Proofs

Inspect the live deployed `ProofVerifier` contract (`CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV`) and all confirmed transactions in `deployments/testnet/proof-verifier-evidence.json`:
- On-Chain Ed25519: `0052f51c50872ba9084225675c2e8000577b5aa33e299e3b3410ca68f4fd6a6e` (Ledger `6279249`)
- On-Chain ML-DSA-44: `48698a7e4be402be85ab2230b945297d7d7716ca05abc6aebfd1526890b394f0` (Ledger `6279251`)
- On-Chain Groth16 BN254 ZK: `b806e16a99ca3e7cffa8b7563e2948ab0de05ca84e6e72e7417078a8ae5811ba` (Ledger `6279253`)
