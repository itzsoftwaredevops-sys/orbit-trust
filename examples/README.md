# ORBIT TRUST SDK Examples

Runnable examples demonstrating `@orbit-trust/sdk` against a local ORBIT TRUST API connected to **Stellar Testnet (Protocol 30)**.

## Prerequisites

1. Build workspace packages: `npm run build:ts`
2. Ensure PostgreSQL is running (`DATABASE_URL=postgresql://orbit:orbit_dev_password@127.0.0.1:5433/orbit_trust`)
3. Run the automated verification harness (starts the API in-process on an ephemeral port and runs all examples):

```powershell
node scripts/run-phase8-sdk-examples.mjs
```

Or run individually against a running API (`ORBIT_TRUST_API_URL=http://127.0.0.1:4000/api/v1`):

- `node examples/basic-agent/index.mjs` — Network info, 5 live contract IDs, and agent/policy queries
- `node examples/paid-http-service/index.mjs` — x402 V2 supported schemes, MPP capabilities, and verified Stellar payment receipts
- `node examples/reputation-verification/index.mjs` — DataAgent verifiable reputation profile, `reputation-score-v1` methodology, leaderboard, and live Soroban RPC record verification
