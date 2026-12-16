# ORBIT TRUST — TypeScript SDK Architecture (`@orbit-trust/sdk@0.8.0-rc.1`)

## 1. Package Layout & Entry Points

| Entry Point | Target Runtime | Contents |
|---|---|---|
| `@orbit-trust/sdk` | Universal ESM | Full `OrbitTrust` client, 12 domain modules, typed errors, DTOs, `createOrbitTrustFromEnv` |
| `@orbit-trust/sdk/browser` | Browser / Client Components | Strictly zero Node-only imports; safe for browser bundles |
| `@orbit-trust/sdk/server` | Node.js / Next.js Server Components | Includes `createOrbitTrustFromEnv(process.env)` |
| `@orbit-trust/sdk/types` | TypeScript | Strict public DTOs (zero `any`, zero raw DB entities) |

## 2. Domain Modules

`auth`, `agents`, `policies`, `agreements`, `escrows`, `payments`, `receipts`, `proofs`, `reputation`, `transactions`, `network`, `health` — all backed by `@orbit-trust/api-client` (`OrbitHttpClient`).

## 3. Security & Reliability Guarantees

- **Testnet-Only Guard:** Rejects any network other than `stellar:testnet` at initialization.
- **Typed Error Hierarchy:** 12 structured error classes (`OrbitTrustError`, `AuthenticationError`, `AuthorizationError`, `ValidationError`, `NotFoundError`, `RateLimitError`, `NetworkError`, `PolicyViolationError`, `PaymentError`, `SettlementUnknownError`, `ProofVerificationError`, `ContractExecutionError`).
- **Automatic Secret Redaction:** Redacts Stellar secret seeds (`S[A-Z2-7]{55}`), Bearer tokens, and password/secret fields from all error messages and debug logs.
- **Safe Retries & Financial Timeout Guard:** Only idempotent `GET` requests retry on transient `5xx`/timeout; financial mutations (`isFinancialMutation: true`) never auto-retry and surface `SettlementUnknownError` on timeout so callers reconcile on-chain state first.
