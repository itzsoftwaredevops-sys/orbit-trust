# ORBIT TRUST — Cryptographic Compatibility Matrix (Stellar Protocol 30)

_Verified directly against `soroban-sdk 30.0.0`, `stellar-cli 30.0.1`, `rustc 1.99.1`, `wasm32v1-none`, and live Stellar Testnet (`https://soroban-testnet.stellar.org`, Protocol `30`) on 2026-12-16._

| Primitive | Library & Version | Native Rust | WASM (`wasm32v1-none`) | Soroban Contract Host Function | Host Verification | Live Testnet On-Chain Verification |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **SHA-256** | `soroban-sdk 30.0.0` / `node:crypto` | **PASS** | **PASS** | `env.crypto().sha256` | **PASS** | **PASS** (bound in every `ProofVerifier` tx) |
| **Ed25519** | `ed25519-dalek 2.2.0` / `soroban-sdk 30.0.0` | **PASS** | **PASS** | `env.crypto().ed25519_verify` | **PASS** (`@orbit-trust/crypto`) | **PASS** (`0052f51c...4fd6a6e`, L `6279249`) |
| **ML-DSA-44 (NIST FIPS 204)** | `ml-dsa 0.1.3` / `soroban-sdk 30.0.0` | **PASS** | **PASS** | `env.crypto().ml_dsa_44_verify` | **PASS** (`cargo test`) | **PASS** (`48698a7e...0b394f0`, L `6279251`) |
| **Groth16 over BN254** | `ark-groth16 0.5.0` + `ark-bn254 0.5.0` / `soroban-sdk 30.0.0` | **PASS** | **PASS** (verifier) | `env.crypto().bn254().{g1_msm, g1_add, pairing_check}` | **PASS** (`cargo test`) | **PASS** (`b806e16a...e5811ba`, L `6279253`) |

## Measured Artifact & Payload Sizes

- **Ed25519:** 32-byte public key, 64-byte signature.
- **ML-DSA-44 (NIST FIPS 204):** 1,312-byte public key, 2,420-byte signature, domain-separation context `b"orbit-trust-v1"` (14 bytes, max 255 bytes).
- **Groth16 BN254:** 256-byte proof (`A: 64B`, `B: 128B`, `C: 64B`), 4 public inputs (`4 × 32B = 128B`), 5-element IC verifying key.
- **`proof_verifier.wasm`:** `13,685 bytes` optimized (`wasm32v1-none`), SHA-256 `abd1345688a1cf2181aa4465e36229006753e2b58592c1302ec87934083a3a22`.

## Honest Security Limitations
- Supporting ML-DSA-44 in `ProofVerifier` does **not** make the entire Stellar account layer quantum-safe (Stellar accounts and Freighter wallets still sign transactions with Ed25519).
- Groth16 requires a circuit-specific trusted setup (see [ZK_SYSTEM_SELECTION.md](ZK_SYSTEM_SELECTION.md)).
