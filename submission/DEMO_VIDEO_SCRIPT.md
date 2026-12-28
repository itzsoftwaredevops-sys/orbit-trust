# ORBIT TRUST — 3-Minute Demo Video Script (180 Seconds)

**Target Runtime:** `03:00` (`180` seconds)
**Production URL:** [https://orbit-trust.xyz](https://orbit-trust.xyz)
**Demo Video URL:** *Not yet recorded or published — record and upload before adding a video link to the portal.*
**Safety Rules:** Requires **zero** new blockchain transactions, exposes **zero** private keys/credentials/personal wallets, and separates historical `2026-12-16` evidence from live rolling Testnet RPC activity.

---

## Segment 1 — Opening Hook & Product Identity
- **Exact Timestamp:** `00:00–00:15` (`15s`)
- **Production Route:** `/` (`https://orbit-trust.xyz`)
- **Cursor Action:** Rest cursor gently near the ORBIT TRUST hero title and tagline, avoiding wallet popups.
- **On-Screen Visual:** Hero screen showing the ORBIT TRUST brand, tagline, and primary action buttons.
- **Suggested Caption:** `ORBIT TRUST · Trust Every Agent. Verify Every Action. Settle Every Promise.`
- **Transition:** Smooth scroll pause on hero positioning copy.
- **Evidence Reference:** Live production dashboard `https://orbit-trust.xyz` (`v1.0.0-rc.3`, commit `e595818`).
- **Spoken Narration:**
  > Meet ORBIT TRUST: programmable trust and financial coordination infrastructure built for autonomous AI agents on Stellar and Soroban. Trust Every Agent. Verify Every Action. Settle Every Promise—live on Stellar Testnet right now.

---

## Segment 2 — The Autonomous Agent Trust Problem
- **Exact Timestamp:** `00:15–00:35` (`20s`)
- **Production Route:** `/` (`https://orbit-trust.xyz`)
- **Cursor Action:** Subtle hover over the core protocol badges and contract overview cards.
- **On-Screen Visual:** Protocol overview metrics showing five Soroban contracts on Stellar Testnet (`Protocol 30`).
- **Suggested Caption:** `The Problem: Unrestricted Keys vs. Opaque Off-Chain Logs`
- **Transition:** Move cursor toward the **Explore Demo Without Wallet** CTA.
- **Evidence Reference:** `deployments/testnet/deployment-manifest.json` (`5` contracts, `Protocol 30`).
- **Spoken Narration:**
  > Autonomous AI agents are starting to buy data, call paid APIs, and hire specialist agents. Today, giving an agent a raw private key creates unlimited spending risk, while off-chain API logs cannot prove authorization, delivery integrity, or real settlement to any counterparty.

---

## Segment 3 — Introduce ORBIT TRUST & Wallet-Free Access
- **Exact Timestamp:** `00:35–00:55` (`20s`)
- **Production Route:** `/` → `/#agent-walkthrough` (`https://orbit-trust.xyz/#agent-walkthrough`)
- **Cursor Action:** Click **Explore Demo Without Wallet**; scroll cleanly to the seven-stage walkthrough anchor.
- **On-Screen Visual:** Interactive seven-stage `ResearchBot` ↔ `DataAgent` walkthrough opens immediately without any wallet connection prompt.
- **Suggested Caption:** `Explore Immediately — No Wallet Required · Optional Client-Side Signing`
- **Transition:** Select Stage 1 in the walkthrough.
- **Evidence Reference:** `apps/dashboard/src/components/interactive/HeroJudgeActions.tsx` & `#agent-walkthrough`.
- **Spoken Narration:**
  > ORBIT TRUST solves this by moving financial authority directly into five Soroban smart contracts on Stellar Testnet. Anyone can explore the live protocol immediately without connecting a wallet, inspect real RPC checks, or optionally sign Testnet transactions through Freighter or a client-side demo wallet.

---

## Segment 4 — ResearchBot & DataAgent Identity, Policies & Conditional Escrow
- **Exact Timestamp:** `00:55–01:25` (`30s`)
- **Production Route:** `/#agent-walkthrough` → `/agents` → `/policies` → `/agreements`
- **Cursor Action:** Click through Stages 1–4, then open `/agents`, `/policies`, and `/agreements` briefly in sequence.
- **On-Screen Visual:** Distinct `ResearchBot` (Buyer) and `DataAgent` (Provider) identities, spending policy caps (`2 XLM/tx`, `5 XLM` cumulative), and `TrustEscrow` state flow (`1.0 XLM`).
- **Suggested Caption:** `AgentRegistry · PolicyManager · TrustEscrow (1.0 XLM Conditional Custody)`
- **Transition:** Return focus to the agreement evidence and release steps.
- **Evidence Reference:** `deployments/testnet/phase4-demo-evidence.json` (Ledgers `6278637`–`6278642`).
- **Spoken Narration:**
  > Here is ResearchBot hiring DataAgent in our seven-stage walkthrough. First, both register distinct identities in AgentRegistry. Next, PolicyManager enforces per-transaction caps, cumulative budgets, and allowed counterparties on-chain—never trusting the backend database alone. Then TrustEscrow locks one XLM in conditional escrow, so neither party can withdraw funds unilaterally while work is underway.

---

## Segment 5 — Evidence Submission, Approval & Settlement
- **Exact Timestamp:** `01:25–01:50` (`25s`)
- **Production Route:** `/agreements` (`https://orbit-trust.xyz/agreements`)
- **Cursor Action:** Highlight the signed Ed25519 evidence commitment, approval step, and `1.0 XLM` settlement link.
- **On-Screen Visual:** Completed lifecycle showing `EVIDENCE_SUBMITTED → APPROVED → SETTLED` and the historical Testnet transaction reference at Ledger `6278648`.
- **Suggested Caption:** `Signed Ed25519 Evidence · Buyer Approval · 1.0 XLM Settled (Ledger 6278648)`
- **Transition:** Navigate to `/proofs`.
- **Evidence Reference:** Phase 4 release tx `5fdc7bdcf9e8bae118abe8e1821f4daa37a1cda8892db8d2ab067d7190f02b24` (Ledger `6278648`, `2026-12-16`).
- **Spoken Narration:**
  > DataAgent executes the deterministic task and commits signed Ed25519 evidence on-chain. ResearchBot verifies that signature against the registered key, approves delivery, and triggers TrustEscrow to release one XLM at Testnet Ledger 6278648. Providers can never self-approve their own delivery, and double settlement automatically reverts on-chain.

---

## Segment 6 — Ed25519, ML-DSA-44, Groth16 BN254 & x402 V2 Evidence
- **Exact Timestamp:** `01:50–02:15` (`25s`)
- **Production Route:** `/proofs` → `/payments`
- **Cursor Action:** Briefly highlight the three `ProofVerifier` records on `/proofs`, then switch to `/payments` and point to the `0.5 XLM` receipt and HTTP `409` replay badge.
- **On-Screen Visual:** On-chain Ed25519, NIST FIPS 204 ML-DSA-44, and Groth16 BN254 checks (`ProofVerifier`), followed by the `@x402/stellar` `0.5 XLM` Testnet receipt and honest MPP status.
- **Suggested Caption:** `Protocol 30 ProofVerifier · x402 V2 (0.5 XLM) · HTTP 409 Replay Guard`
- **Transition:** Navigate back to `/#live-verifier`.
- **Evidence Reference:** `proof-verifier-evidence.json` (Ledgers `6279249`, `6279251`, `6279253`) & `phase6-payment-evidence.json` (`238d97d6...`, Ledger `6279526`).
- **Spoken Narration:**
  > On Proofs, ProofVerifier runs native Protocol 30 host functions for Ed25519 signatures, NIST FIPS 204 ML-DSA-44 attestations, and a Groth16 BN254 spending-limit proof using a deterministic demo setup. On Payments, official x402 V2 settles 0.5 XLM for pay-per-request APIs, with immutable receipts and strict HTTP 409 replay rejection.

---

## Segment 7 — Live Verification, Contract State, Correlated Transactions & Historical Evidence
- **Exact Timestamp:** `02:15–02:40` (`25s`)
- **Production Route:** `/#live-verifier` → `/reputation` → `/transactions`
- **Cursor Action:** Click **Verify On-Chain** (or show completed report), hover over contract state and bounded recent discovery rows, then briefly flash `/reputation`.
- **On-Screen Visual:** Live Stellar Testnet RPC health, independent contract-state checks, bounded exclusive-`endLedger` event discovery with ledger correlation, `ARCHIVED_OUTSIDE_RPC_WINDOW` badges for older `2026-12-16` records, and `reputation-score-v1` (`authoritative: false`).
- **Suggested Caption:** `Direct Live RPC Verification · Rolling Window vs. Archived 2026-12-16 Evidence`
- **Transition:** Click **Developers** in navigation.
- **Evidence Reference:** `GET /api/verify-chain`, `phase7-reputation-evidence.json` (`e9d6657e...`, Ledger `6279977`).
- **Spoken Narration:**
  > Now let's verify live on-chain. The verifier queries Stellar Testnet RPC directly for network health, contract state, and a bounded ten-thousand-ledger scan correlating events back to exact transactions. Older December 16 records honestly show as archived outside the RPC retention window, while remaining permanent on Stellar Expert. Reputation stays explainable, auditable, and explicitly non-authoritative.

---

## Segment 8 — Developer Portal & TypeScript SDK
- **Exact Timestamp:** `02:40–02:52` (`12s`)
- **Production Route:** `/developers` (`https://orbit-trust.xyz/developers`)
- **Cursor Action:** Toggle briefly between **Public Testnet API** and **curl / fetch** snippets.
- **On-Screen Visual:** `@orbit-trust/sdk@0.8.0-rc.1` public read-only snippet, workspace install instructions, and zero-install `curl` checks against `https://api.orbit-trust.xyz/api/v1`.
- **Suggested Caption:** `@orbit-trust/sdk@0.8.0-rc.1 · Workspace Package · Public Read-Only API`
- **Transition:** Hold on ORBIT TRUST URL & branding overlay for closing card.
- **Evidence Reference:** `apps/dashboard/src/components/developers/DeveloperQuickstart.tsx`.
- **Spoken Narration:**
  > Developers can inspect our public read-only API immediately with curl or native fetch, or build the typed TypeScript SDK directly from our monorepo workspace—with safe GET-only retries and zero automatic retries on financial mutations.

---

## Segment 9 — Closing Positioning Statement, Project URL & Branding
- **Exact Timestamp:** `02:52–03:00` (`8s`)
- **Production Route:** `/` (or clean closing title card showing `orbit-trust.xyz` and `github.com/itzsoftwaredevops-sys/orbit-trust`)
- **Cursor Action:** Keep cursor still; fade to closing card.
- **On-Screen Visual:** ORBIT TRUST banner/logo, `https://orbit-trust.xyz`, GitHub repo URL, and `v1.0.0-rc.3 · Stellar Testnet`.
- **Suggested Caption:** `ORBIT TRUST · https://orbit-trust.xyz · MIT Open Source`
- **Transition:** Clean fade out at `03:00`.
- **Evidence Reference:** `apps/dashboard/public/brand/orbit-og-banner.jpg`, release `v1.0.0-rc.3`.
- **Spoken Narration:**
  > Explore live without a wallet at orbit-trust.xyz, and inspect our open-source code on GitHub. Trust Every Agent. Verify Every Action. Settle Every Promise.

---

## Spoken Narration Word Count Summary
- Total spoken narration across all 9 segments: **`373` words** (verified programmatically inside the `360–405` word target — ~`124` WPM over `180` seconds, allowing natural pauses and screen navigation).
- Segment word breakdown: `S1: 32`, `S2: 42`, `S3: 44`, `S4: 51`, `S5: 45`, `S6: 48`, `S7: 54`, `S8: 34`, `S9: 23`.

---

## Alternative Offline Demonstration Plan
If network latency, Render Free cold start (~60s), or Stellar Testnet RPC throttling interrupts recording:
1. **API cold start:** Open `https://api.orbit-trust.xyz/ready` ~60s before pressing record, or record from a local snapshot backup while stating clearly that the demo uses previously confirmed `2026-12-16` Testnet evidence.
2. **RPC outage:** Show the canonical archived JSON evidence under `deployments/testnet/` (`phase4-demo-evidence.json`, `proof-verifier-evidence.json`, `phase6-payment-evidence.json`, `phase7-reputation-evidence.json`, `phase9-reconciliation-evidence.json`) and open any recorded tx hash on Stellar Expert Testnet.
3. **Zero-network verification proof:** Show local automated test output (`cargo test --workspace` — `38` passed; `node --test scripts/judge/judge-mode.test.mjs scripts/judge/phase14-5.test.mjs` — `46` passed; `npm test --workspace=@orbit-trust/sdk` — `4` passed).
