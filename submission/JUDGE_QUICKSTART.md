# ORBIT TRUST — 3-Minute Judge Quickstart

Evaluate **ORBIT TRUST** (`v1.0.0-rc.3`, Stellar Testnet `Protocol 30`) directly in your browser in about **3 minutes**—**no wallet, login, or local install required**.

## 9-Step Evaluation Path

1. **Open the public application:** Visit [https://orbit-trust.xyz](https://orbit-trust.xyz). Confirm the hero, tagline, and five Soroban contract summary cards render cleanly.
2. **Explore without a wallet:** Click **Explore Demo Without Wallet** on the hero to jump straight into the protocol walkthrough—no Freighter extension or seed phrase is needed.
3. **Inspect the seven-stage agent walkthrough:** Step through [https://orbit-trust.xyz/#agent-walkthrough](https://orbit-trust.xyz/#agent-walkthrough) to trace `ResearchBot` ↔ `DataAgent` from identity registration to conditional escrow release.
4. **Review spending policies and escrow:** Open [`/agents`](https://orbit-trust.xyz/agents), [`/policies`](https://orbit-trust.xyz/policies), and [`/agreements`](https://orbit-trust.xyz/agreements) to inspect on-chain identities, per-tx/cumulative caps, and the `TrustEscrow` lifecycle (`1.0 XLM` historical release at Ledger `6278648`).
5. **Examine payments and cryptographic verification:** Open [`/payments`](https://orbit-trust.xyz/payments) (`0.5 XLM` `@x402/stellar` receipt, Ledger `6279526`, HTTP `409` replay rejection, honest MPP status) and [`/proofs`](https://orbit-trust.xyz/proofs) (Ed25519, NIST FIPS 204 ML-DSA-44, Groth16 BN254).
6. **Run live on-chain verification:** Scroll to [https://orbit-trust.xyz/#live-verifier](https://orbit-trust.xyz/#live-verifier) and trigger **Verify On-Chain**. It queries Stellar Testnet RPC directly for network health, contract state, bounded recent activity (`10,000` ledgers, exclusive `endLedger`), and transaction-to-event ledger correlation.
7. **Inspect reputation and transaction evidence:** Check [`/reputation`](https://orbit-trust.xyz/reputation) (`ReputationRegistry` facts + non-authoritative `reputation-score-v1` with Anti-Sybil flags) and [`/transactions`](https://orbit-trust.xyz/transactions) (Stellar Expert links for every hash).
8. **Explore the Developer Portal:** Visit [`/developers`](https://orbit-trust.xyz/developers) to copy zero-install `curl`/`fetch` checks against `https://api.orbit-trust.xyz/api/v1` and inspect `@orbit-trust/sdk@0.8.0-rc.1` workspace build steps.
9. **Review the published release and source code:** Inspect release [`v1.0.0-rc.3`](https://github.com/itzsoftwaredevops-sys/orbit-trust/releases/tag/v1.0.0-rc.3), merged [PR #1](https://github.com/itzsoftwaredevops-sys/orbit-trust/pull/1), green [CI run `52302490524`](https://github.com/itzsoftwaredevops-sys/orbit-trust/actions/runs/52302490524), and the [GitHub repository](https://github.com/itzsoftwaredevops-sys/orbit-trust).

## Operational Notes for Judges

- **No wallet required:** All 11 public dashboard routes and live RPC verification work completely wallet-free.
- **Testnet-only scope:** All contracts, assets, and endpoints run strictly on **Stellar Testnet (`Protocol 30`)**. Mainnet is disabled.
- **Potential API cold starts:** The read-only public judge API runs on Render Free (sleeps after ~15m idle, ~60s wake). If a card shows unavailable or `—`, wait briefly, click **Retry now**, or warm [https://api.orbit-trust.xyz/ready](https://api.orbit-trust.xyz/ready).
- **Historical evidence retention:** Public Soroban RPC nodes retain roughly ~7 days of ledger history. Canonical `2026-12-16` flagship transactions (`1.0 XLM` escrow, `0.5 XLM` x402, `ProofVerifier`, `ReputationRegistry`) honestly show `ARCHIVED_OUTSIDE_RPC_WINDOW` on live RPC while remaining permanently verifiable on Stellar Expert and under `deployments/testnet/`.
- **Optional wallet interactions:** State-changing actions (agent registration, policies, escrow, proofs, SDEX swaps) require explicit user authorization via **Freighter** or a client-side **Testnet Demo Wallet** funded by Friendbot. Private keys never touch the server.
- **Retrying unavailable services:** Use **Retry now** on snapshot cards or re-run **Verify On-Chain** after cooldown if Stellar Testnet RPC temporarily throttles.
