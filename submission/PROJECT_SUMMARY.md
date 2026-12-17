# ORBIT TRUST — Project Summary

**Problem:** Autonomous AI agents cannot safely transact with money when identity, spending limits, delivery evidence, and settlement rely on unrestricted private keys or opaque centralized databases.

**Solution:** ORBIT TRUST enforces agent identity (`AgentRegistry`), delegated spending caps (`PolicyManager`), conditional escrow custody (`TrustEscrow`), native cryptographic proof verification (`ProofVerifier`), and immutable reputation provenance (`ReputationRegistry`) directly in Soroban smart contracts on Stellar Testnet, paired with official `@x402/stellar@2.34.0` HTTP 402 payments, a replay-safe PostgreSQL event indexer, a Next.js 15 Dashboard, and `@orbit-trust/sdk`.

**Why Stellar:** Fast (~5s) deterministic finality, low transaction fees suitable for autonomous micro-settlements, SEP-41 asset contracts, native Protocol 30 cryptographic host functions (`ed25519_verify`, `ml_dsa_44_verify`, `bn254().pairing_check`), and official x402 V2 support (`@x402/stellar`).
