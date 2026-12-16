# `@orbit-trust/sdk`

Official TypeScript SDK for **ORBIT TRUST** on **Stellar Testnet (Protocol 30)**.

## Installation (Monorepo / Local)

```bash
npm install @orbit-trust/sdk
```

## Quickstart

```ts
import { OrbitTrust } from '@orbit-trust/sdk';

const orbit = new OrbitTrust({
  baseUrl: 'http://127.0.0.1:4000/api/v1',
  network: 'stellar:testnet',
});

const network = await orbit.network.getInfo();
const contracts = await orbit.network.getContracts();
const analytics = await orbit.reputation.getAnalytics();
```

## Entry Points

- `@orbit-trust/sdk` — Universal ESM entry point
- `@orbit-trust/sdk/browser` — Browser-safe entry point (zero Node-only imports)
- `@orbit-trust/sdk/server` — Server entry point with `createOrbitTrustFromEnv()`
- `@orbit-trust/sdk/types` — Public TypeScript DTOs

## Security Guarantees

- Never holds private keys or bypasses Soroban on-chain authorization.
- Automatically redacts Stellar secret keys (`S...`) and bearer tokens from errors and logs.
- Never auto-retries financial mutations; timeouts throw `SettlementUnknownError` to prevent double-spend.
