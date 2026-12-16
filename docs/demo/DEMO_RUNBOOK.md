# ORBIT TRUST — Phase 4 Live Testnet Demo Runbook

## Prerequisites
- Node.js `>= 20`, Rust + `stellar-cli 30.0.1`
- Local PostgreSQL running with `0001_initial_schema` applied (`npm run db:migrate`)
- Funded Stellar Testnet identities in Stellar CLI keystore: `orbit-buyer`, `orbit-provider`, `orbit-arbitrator`

## Step-by-Step Reproduction

```powershell
# 1. Build all TypeScript workspaces
npm run build:ts

# 2. Execute the live ResearchBot <-> DataAgent Testnet escrow workflow & index events
$env:DATABASE_URL="postgresql://orbit:orbit_dev_password@127.0.0.1:5433/orbit_trust"
node apps/demo-agents/dist/index.js

# 3. Start the Fastify REST API (Terminal 1)
$env:DATABASE_URL="postgresql://orbit:orbit_dev_password@127.0.0.1:5433/orbit_trust"
npm run start --workspace=@orbit-trust/api

# 4. Start the Dark-First Live Demo Console (Terminal 2)
npm run start --workspace=@orbit-trust/web
# Open http://localhost:3000 (API Swagger docs at http://localhost:4000/docs)
```
