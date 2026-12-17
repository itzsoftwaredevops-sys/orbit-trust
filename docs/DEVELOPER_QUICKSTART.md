# ORBIT TRUST — Developer Quickstart

## 1. Prerequisites
- Node.js `>= 20` (tested `v24.19.0`), npm `>= 10`
- Rust stable (`wasm32v1-none` target) & `stellar-cli 30.0.1`
- PostgreSQL 16+ (via `docker-compose.yml` or local instance)

## 2. Install, Migrate & Build

```powershell
cp .env.example .env
npm install
npm run typecheck
npm run build:ts
node scripts/db-migrate.mjs up
```

## 3. Start Local Services

```powershell
# Terminal 1: Fastify REST v1 API (http://127.0.0.1:4000, OpenAPI at /docs)
npm start --workspace=@orbit-trust/api

# Terminal 2: Next.js 15.5.31 Dashboard (http://127.0.0.1:3000)
npm run dev --workspace=@orbit-trust/dashboard
```

## 4. Run Automated Demos & Verifications

```powershell
# SDK examples against live API + PostgreSQL + Stellar Testnet RPC
node scripts/run-phase8-sdk-examples.mjs

# Independent 5-contract + 5-transaction live Testnet RPC reconciliation
node scripts/verify-phase9-testnet-reconciliation.mjs

# Full Rust contract test suite (38 tests)
cargo test --workspace
```
