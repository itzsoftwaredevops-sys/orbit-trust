# ORBIT TRUST — Next.js App Router Dashboard Architecture (`apps/dashboard`)

## 1. Stack & Versions

- **Framework:** Next.js `15.5.31` (App Router, patched against CVE-2025-66478)
- **UI Runtime:** React `19.1.0` + React DOM `19.1.0`
- **Styling:** Tailwind CSS `4.1.8` + Lucide React `0.511.0`
- **Data Access:** Server Components calling `@orbit-trust/sdk/server` (`createOrbitTrustFromEnv`)

## 2. Route Map

- `/` — Protocol Overview (live Protocol 30 ledger, 5 deployed contracts, indexed events, agent/agreement/receipt/reputation metrics)
- `/agents` — Autonomous Agents (`AgentRegistry`)
- `/policies` — Spending Policies (`PolicyManager` authority disclosure)
- `/agreements` — Agreements & Conditional Escrow (`TrustEscrow` custody disclosure)
- `/payments` — Agentic Payments (x402 V2 live 0.5 XLM Testnet receipt, HTTP 409 replay protection, persisted receipts, honest MPP `stellarMethodSupported: false` disclosure)
- `/proofs` — Cryptographic Proof Explorer (`ProofVerifier` Ed25519, ML-DSA-44 FIPS 204, Groth16 BN254 + scope disclaimer)
- `/reputation` — Reputation & Verifiable Agent History (`reputation-score-v1`, `authoritative: false` off-chain disclaimer, leaderboard, live Testnet txs)
- `/transactions` — Testnet Transaction & Event Explorer (validated Stellar Expert Testnet links)
- `/developers` — Developer Portal (`@orbit-trust/sdk` quickstart, entry points, runnable examples)
- `/settings` — Network & Security Settings
- `/login`, `/api/auth/login`, `/api/auth/logout` — `HttpOnly`, `SameSite=Lax` cookie session auth (zero `localStorage` tokens)

## 3. Security Headers (`next.config.ts`)

`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `poweredByHeader: false`.
