# ORBIT TRUST — Demo Video Script (2m 45s)

| Time | Visual | Voiceover |
| :--- | :--- | :--- |
| `0:00–0:20` | Dashboard `/` (Protocol Overview, 5 live contracts, Ledger badge) | "Giving an AI agent a raw wallet key is a security disaster. ORBIT TRUST is on-chain trust and financial coordination infrastructure for autonomous agents on Stellar Testnet." |
| `0:20–0:50` | `/agents` & `/policies` (`ResearchBot`, `DataAgent`, `PolicyManager` link) | "Agents register verifiable identities in `AgentRegistry` and operate under on-chain `PolicyManager` caps—per-transaction limits, cumulative quotas, and counterparty allowlists." |
| `0:50–1:25` | `/agreements` & `/proofs` (1.0 XLM settlement + Ed25519 / ML-DSA-44 / Groth16 BN254) | "For multi-step tasks, `TrustEscrow` holds funds until signed execution evidence is verified and approved. `ProofVerifier` verifies Ed25519, NIST FIPS 204 ML-DSA-44, and Groth16 BN254 ZK proofs natively on Protocol 30." |
| `1:25–1:55` | `/payments` (x402 V2 0.5 XLM receipt, Stellar Expert link, HTTP 409 replay badge, MPP status) | "For instant HTTP APIs, ResearchBot handles HTTP 402 via official `@x402/stellar`, settling `0.5 XLM` on Testnet with an immutable RPC-verified receipt and HTTP 409 replay protection." |
| `1:55–2:25` | `/reputation` & `/transactions` (`DataAgent` 79.33%, `reputation-score-v1`, Stellar Expert links) | "Every verified outcome feeds `ReputationRegistry` and our explainable `reputation-score-v1` engine with Anti-Sybil flags—every hash links straight to Stellar Expert." |
| `2:25–2:45` | `/developers` (`@orbit-trust/sdk` snippet + terminal output of `run-phase8-sdk-examples.mjs`) | "Integrate the full protocol via `@orbit-trust/sdk`. ORBIT TRUST: Trust Every Agent. Verify Every Action. Settle Every Promise." |
