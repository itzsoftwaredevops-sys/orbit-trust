# ORBIT TRUST — Demo Contingency Plan

> **Honesty Rule:** If falling back to previously recorded evidence during an outage, state explicitly to judges that the displayed artifacts are previously confirmed Testnet evidence rather than newly submitted live transactions.

| Failure Scenario | Fallback Action |
| :--- | :--- |
| **Stellar Testnet RPC slow or unavailable** | Show the previously confirmed evidence JSONs (`deployments/testnet/phase4-demo-evidence.json`, `proof-verifier-evidence.json`, `phase6-payment-evidence.json`, `phase7-reputation-evidence.json`, `phase9-reconciliation-evidence.json`) and open any recorded tx hash directly on `https://stellar.expert/explorer/testnet/tx/<hash>`. |
| **Local PostgreSQL unavailable** | Run pure Rust contract verification (`cargo test --workspace`, 38 tests) and SDK unit tests (`npm test --workspace=@orbit-trust/sdk`, 3 tests) which require zero external services, and inspect `docs/STELLAR_TESTNET_EVIDENCE.md`. |
| **Browser/Dashboard port conflict** | Run `npm run start --workspace=@orbit-trust/dashboard -- -p 3001` or demonstrate the full API + SDK live output via `node scripts/run-phase8-sdk-examples.mjs`. |
