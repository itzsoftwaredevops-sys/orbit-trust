# ORBIT TRUST — Cryptographic Proof Verification

ORBIT TRUST's `ProofVerifier` contract (`CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV`) executes native Stellar Protocol 30 cryptographic host functions directly on-chain.

## Distinct Verification Guarantees (Do Not Conflate)

| Mechanism | What It Proves | What It Does **NOT** Prove |
| :--- | :--- | :--- |
| **Stellar Transaction Signatures (Ed25519)** | The Stellar account authorized a Soroban ledger transaction. | Does not provide post-quantum network consensus security. |
| **Agent Ed25519 Evidence Signatures (`env.crypto().ed25519_verify`)** | Holder of the registered Ed25519 private key signed the exact canonical message; message was not altered after signing. | Does **not** guarantee that factual statements inside the dataset are true in the real world. |
| **ML-DSA-44 Verification (`env.crypto().ml_dsa_44_verify`, NIST FIPS 204)** | A post-quantum ML-DSA-44 signature (`1,312 B` pubkey, `2,420 B` sig) is valid over the bound message and context inside Soroban. | Does **not** make Stellar network transaction signatures quantum-resistant. |
| **Groth16 BN254 ZK Proof (`env.crypto().bn254().pairing_check`)** | The prover knows a witness satisfying `SpendingLimitCircuit` (`spend <= max_limit` without revealing private spend) against the registered verification key. | Uses a deterministic demonstration setup seed (not a multi-party trusted-setup ceremony); requires an MPC ceremony before Mainnet. |
