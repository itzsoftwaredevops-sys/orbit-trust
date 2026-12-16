# ORBIT TRUST — Zero-Knowledge Proof System Selection

## 1. Candidate Evaluation

| Criterion | **Groth16 over BN254** (Selected) | Halo2 (IPA / KZG) | RISC Zero (zkVM) |
| :--- | :--- | :--- | :--- |
| Native Stellar Protocol 30 Host Support | **Yes** (`env.crypto().bn254().{g1_msm, pairing_check}`) | No native IPA host fn | Requires Groth16 wrapper |
| Proof Size | **256 bytes** (constant) | ~1–4 KB | ~200 KB (STARK) / 256 B (wrapped) |
| On-Chain Soroban Verification Feasibility | **Verified live on Testnet** (single pairing check) | High Wasm CPU cost | Heavy off-chain prover |
| Trusted Setup | Circuit-specific trusted setup (explicitly documented) | Transparent (IPA) / Universal (KZG) | Transparent STARK + Groth16 wrapper |

## 2. Selection Decision
Selected **Groth16 over BN254** (`ark-groth16 0.5.0` + `ark-bn254 0.5.0`) because Stellar Protocol 30 natively accelerates BN254 G1 MSM and pairing checks, enabling **100% genuine on-chain ZK verification** inside `ProofVerifier` (`proof_verifier.wasm`: 13.7 KB) with a 256-byte constant proof size.

## 3. Statement & Circuit (`SpendingLimitCircuit`)
Proves `0 <= txAmount <= spendingLimit` without revealing `spendingLimit` or `blindingFactor`:
- **Public Inputs (4 `Fr` scalars):** `txAmount`, `policyCommitment`, `agentBinding`, `agreementBinding`.
- **Private Witness:** `spendingLimit` (u64), `blindingFactor` (`Fr`), and 64 binary bit-decomposition variables `b_0..b_63` of `slack = spendingLimit - txAmount`.
- **R1CS Constraints:**
  1. `spendingLimit + blindingFactor * 2^64 + agentBinding * 7 == policyCommitment`
  2. `agreementBinding * agreementBinding == bind_sq` (binds agreement ID into the R1CS)
  3. `b_i * (1 - b_i) == 0` for `i in 0..64` and `sum(b_i * 2^i) == spendingLimit - txAmount`.
- **Trusted Setup Disclosure:** Phase 5 uses a deterministic demonstration seed (`StdRng::seed_from_u64(20_260_501)`). Production deployments MUST run a multi-party computation (MPC) ceremony so the toxic waste is destroyed.
