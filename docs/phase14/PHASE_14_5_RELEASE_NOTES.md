# ORBIT TRUST — Phase 14.5 Release Notes (Proposed)

- **Recommended Next Release Candidate:** `v1.0.0-rc.3` (preceding tag: `v1.0.0-rc.2`)
- **Deployment Scope:** **Dashboard-only** (`apps/dashboard`). No changes to Render API, Neon PostgreSQL, Spaceship DNS, `package-lock.json`, or deployed Soroban smart contracts.

## Highlights
1. **Wallet-Free Judge Onboarding:** Hero now leads with **Explore Demo Without Wallet** (`#agent-walkthrough`), **Connect Wallet**, and **Verify On-Chain** (`#live-verifier`), with **Take a Guided Tour** strictly user-triggered.
2. **Production Developer Portal:** Primary SDK quickstart now targets `https://api.orbit-trust.xyz/api/v1` with valid read-only methods, separate Local Development tab, zero-install `curl`/`fetch` snippets, honest workspace installation instructions, and Copy Code buttons.
3. **Clear Testnet Disclosures:** Eliminated `"free XLM"` wording and hardcoded balance fallbacks in favor of `Create Testnet Demo Wallet`, `Balance unavailable`, and explicit no-real-monetary-value notices.
4. **Live Activity & Archived Evidence Verifier:** Separated Live Network Health (Section A), Recent Verified Activity + live contract state (Section B), and Archived Historical Evidence (Section C) using 9 explicit verification states and bounded `getEvents` + independent `getTransaction` checks.

## Rollback Procedure
- Revert dashboard deployment in Vercel to previous Production commit `81bb9247b858e7868d26abd2c3e96590b44593fe`. No database or contract rollback is needed.

## Post-Deployment Verification Checklist
- Confirm Vercel Production commit SHA and HTTPS (`https://orbit-trust.xyz`, `www` redirect).
- Confirm `https://api.orbit-trust.xyz/ready`, `/api/v1/network`, `/api/v1/contracts`.
- Verify all 11 dashboard routes return HTTP `200`, wallet-free exploration works, Developer Portal renders public HTTPS API, and `/api/verify-chain` displays Sections A/B/C accurately.
