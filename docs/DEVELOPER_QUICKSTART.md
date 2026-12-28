# ORBIT TRUST — Developer Quickstart

## 0. Immediate Public Testnet API Access (Zero Install)

Query the live, read-only public judge API (`https://api.orbit-trust.xyz/api/v1`) immediately with no API key, wallet, or local database:

```bash
curl -sS https://api.orbit-trust.xyz/ready
curl -sS https://api.orbit-trust.xyz/api/v1/health
curl -sS https://api.orbit-trust.xyz/api/v1/network
curl -sS https://api.orbit-trust.xyz/api/v1/contracts
```

> Browser CORS is intentionally restricted to `https://orbit-trust.xyz`; run cross-origin checks from Node.js or `curl`. Render Free may take ~60s to wake after ~15 minutes idle. Auth, paid, and mutating routes intentionally return `404 JUDGE_READ_ONLY`.

### `@orbit-trust/sdk@0.8.0-rc.1` Availability

`@orbit-trust/sdk@0.8.0-rc.1` is **not yet published on the public npm registry**. Build it directly from the monorepo workspace:

```bash
git clone https://github.com/itzsoftwaredevops-sys/orbit-trust.git
cd orbit-trust
npm ci
npm run build --workspace=@orbit-trust/shared
npm run build --workspace=@orbit-trust/api-client
npm run build --workspace=@orbit-trust/sdk
```

Then query the public read-only API:

```js
import { OrbitTrust } from '@orbit-trust/sdk';

const orbit = new OrbitTrust({
  baseUrl: 'https://api.orbit-trust.xyz/api/v1',
  network: 'stellar:testnet',
});

const [network, contracts] = await Promise.all([
  orbit.network.getInfo(),
  orbit.network.getContracts(),
]);
console.log({ network, contracts });
```

Interactive snippets are also live at [https://orbit-trust.xyz/developers](https://orbit-trust.xyz/developers).

---

## 1. Local Full-Stack Prerequisites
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
