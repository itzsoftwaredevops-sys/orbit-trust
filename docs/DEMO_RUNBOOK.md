# ORBIT TRUST — Demo Runbook

## Pre-Flight Checklist (5 Minutes Before Demo)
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
