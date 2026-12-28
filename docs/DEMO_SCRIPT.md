# ORBIT TRUST — Live Judge Demo Script (3 Minutes)

**Target Duration:** 3 min 00 sec (`180` seconds)
**Production URL:** [https://orbit-trust.xyz](https://orbit-trust.xyz) (no wallet required to explore)
**Detailed Timed Video Narration (360–405 words):** [submission/DEMO_VIDEO_SCRIPT.md](../submission/DEMO_VIDEO_SCRIPT.md)
**Self-Guided 9-Step Checklist:** [submission/JUDGE_QUICKSTART.md](../submission/JUDGE_QUICKSTART.md)

1. **Opening & Wallet-Free Access (`0:00–0:55`) — `/` & `/#agent-walkthrough`:**
   Open [https://orbit-trust.xyz](https://orbit-trust.xyz) and click **Explore Demo Without Wallet**. Explain why autonomous AI agents cannot safely hold unrestricted private keys and highlight the five live Soroban contracts on Stellar Testnet (`Protocol 30`).
2. **Identity, Policies & Escrow (`0:55–1:50`) — `/#agent-walkthrough`, `/agents`, `/policies`, `/agreements`:**
   Walk through `ResearchBot` ↔ `DataAgent`: `AgentRegistry` identities, `PolicyManager` spending caps, `TrustEscrow` conditional custody (`1.0 XLM` historical settlement at Ledger `6278648`), signed Ed25519 evidence submission, buyer approval, and release.
3. **Cryptography & x402 V2 Payments (`1:50–2:15`) — `/proofs` & `/payments`:**
   Show native Protocol 30 `ProofVerifier` checks (Ed25519, NIST FIPS 204 ML-DSA-44, Groth16 BN254) and the historical `0.5 XLM` `@x402/stellar@2.34.0` payment at Ledger `6279526` with HTTP `409` replay rejection.
4. **Live On-Chain Verification (`2:15–2:40`) — `/#live-verifier`, `/reputation`, `/transactions`:**
   Run **Verify On-Chain** directly against live Stellar Testnet RPC (health, contract state, bounded exclusive-`endLedger` scan, ledger correlation) and explain why `2026-12-16` records show `ARCHIVED_OUTSIDE_RPC_WINDOW` on rolling ~7-day RPC while staying permanent on Stellar Expert. Show `reputation-score-v1` (`authoritative: false`).
5. **Developer Portal & Close (`2:40–3:00`) — `/developers`:**
   Show `@orbit-trust/sdk@0.8.0-rc.1` workspace quickstart and zero-install public `curl`/`fetch` checks against `https://api.orbit-trust.xyz/api/v1`. Close on *"Trust Every Agent. Verify Every Action. Settle Every Promise."*
