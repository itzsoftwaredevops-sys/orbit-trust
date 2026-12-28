# ORBIT TRUST — Demo Runbook

## 1. Hosted Production Pre-Flight (`https://orbit-trust.xyz`, Recommended)
1. Warm the Render Free judge API (sleeps after ~15m idle; ~60s wake):
   ```bash
   curl -sS https://api.orbit-trust.xyz/ready
   ```
   Expected JSON: `{ "ok": true, "database": "connected", "network": "testnet" }`.
2. Confirm live chain verification endpoint returns healthy Testnet RPC state:
   ```bash
   curl -sS https://orbit-trust.xyz/api/verify-chain
   ```
3. Pre-open tabs:
   - [https://orbit-trust.xyz/#agent-walkthrough](https://orbit-trust.xyz/#agent-walkthrough)
   - [https://orbit-trust.xyz/#live-verifier](https://orbit-trust.xyz/#live-verifier)
   - [https://orbit-trust.xyz/developers](https://orbit-trust.xyz/developers)
4. Verify no personal wallet extension popup or credentials appear in the screen-share window.

## 2. Local Self-Hosted Pre-Flight (5 Minutes Before Demo)
1. Confirm PostgreSQL is listening (`127.0.0.1:5433`) and migrations `0001`–`0003` are applied:
   ```powershell
   node scripts/db-migrate.mjs status
   ```
2. Confirm Stellar Testnet RPC health (`Protocol 30`):
   ```powershell
   npm run check:testnet
   ```
3. Start the Fastify API (`http://127.0.0.1:4000`):
   ```powershell
   npm start --workspace=@orbit-trust/api
   ```
4. Start the Next.js 15 Dashboard (`http://127.0.0.1:3000`):
   ```powershell
   npm run start --workspace=@orbit-trust/dashboard
   ```
5. Optional live terminal proof during Q&A:
   ```powershell
   node scripts/run-phase8-sdk-examples.mjs
   node scripts/verify-phase9-testnet-reconciliation.mjs
   ```
