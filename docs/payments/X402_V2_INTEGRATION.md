# ORBIT TRUST — x402 V2 Stellar Integration Guide

## 1. Installed Official Packages

| Package | Version | Role |
|---|---|---|
| `@x402/core` | `2.34.0` | Official x402 V2 protocol types (`PaymentRequired`, `PaymentRequirements`, `PaymentPayload`, `VerifyResponse`, `SettleResponse`) |
| `@x402/stellar` | `2.34.0` | Official Stellar x402 V2 `exact` scheme (`ExactStellarScheme` client & facilitator, `STELLAR_TESTNET_CAIP2`, `USDC_TESTNET_ADDRESS`, `createEd25519Signer`) |
| `@stellar/stellar-sdk` | `17.4.0` | Protocol 30 Soroban RPC & transaction verification |

## 2. Protocol V2 HTTP Flow

1. **Discovery / Unpaid Request:** `ResearchBot` requests `GET /api/v1/paid/research-package/:topic`.
2. **HTTP `402 Payment Required`:** `DataAgent` (`apps/api`) responds with HTTP `402` and Base64-encoded JSON in the `PAYMENT-REQUIRED` header specifying `x402Version: 2`, `scheme: "exact"`, `network: "stellar:testnet"`, `asset`, `amount` (stroops), `payTo`, `maxTimeoutSeconds`, and `extra.areFeesSponsored: true`. The paid resource is never leaked on `402`.
3. **Policy Evaluation & Soroban Auth Signing:** `OrbitStellarX402Client` parses `PAYMENT-REQUIRED`, enforces Testnet-only + asset allowlist + `evaluateSpendingPolicy(...)`, and signs a Soroban SEP-41 token transfer authorization entry via `@x402/stellar/exact/client`.
4. **Paid Retry:** `ResearchBot` retries the exact same HTTP URL with the Base64-encoded `PaymentPayload` in `PAYMENT-SIGNATURE`.
5. **Verification, Settlement & RPC Confirmation:**
   - API checks replay guard (in-flight set + PostgreSQL `payment_intents.payment_id`).
   - Self-hosted Testnet `OrbitStellarX402Facilitator` (`@x402/stellar/exact/facilitator`, `areFeesSponsored: true`) verifies the payload (`verify()`) and settles the Soroban transaction on Stellar Testnet (`settle()`).
   - `issueAndPersistVerifiedReceipt` independently verifies the transaction hash via Soroban RPC `getTransaction` and atomically persists `payment_intents`, immutable `payment_receipts`, and `payment_reconciliation_events` in PostgreSQL.
6. **HTTP `200 OK` + `PAYMENT-RESPONSE`:** API returns the deterministic synthetic research package, the immutable receipt, and the Base64-encoded `PAYMENT-RESPONSE` header.

## 3. Verified Stellar Testnet Assets

| Asset | Contract ID (SEP-41) | Decimals | Status |
|---|---|---|---|
| Native XLM SAC | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` | 7 | **Verified live with `@x402/stellar@2.34.0`** (Tx `238d97d6...`, Ledger `6279526`) |
| Official Testnet USDC | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` | 7 | Allowlisted in `ALLOWED_TESTNET_ASSETS` |

## 4. Reproducible Live Testnet Execution

```powershell
# Ensure local PostgreSQL 19 daemon is listening on 127.0.0.1:5433 and migrations are applied
node scripts/db-migrate.mjs status
node scripts/run-phase6-x402-demo.mjs
```

Evidence is written (without secrets) to `deployments/testnet/phase6-payment-evidence.json`.
