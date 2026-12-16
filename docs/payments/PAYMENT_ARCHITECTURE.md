# ORBIT TRUST — Agentic Payment Architecture (Phase 6)

## 1. Overview

Phase 6 introduces verifiable, policy-governed agentic HTTP payments to ORBIT TRUST so autonomous AI agents (such as `ResearchBot`) can discover paid HTTP endpoints, evaluate payment terms against spending policies, sign Soroban SEP-41 token authorization entries, settle on **Stellar Testnet**, and receive cryptographically and RPC-verified payment receipts.

## 2. Module Topology

| Package / Service | Path | Responsibility |
|---|---|---|
| `@orbit-trust/payment-gateway` | `services/payment-gateway` | 16-state payment machine, official `@x402/stellar@2.34.0` V2 client & self-hosted Testnet facilitator, modular MPP HTTP header adapter, RPC-verified receipt issuer |
| `@orbit-trust/policy-engine` | `packages/policy-engine` | Pre-flight spending policy enforcement (`maxPerTx`, `maxCumulative`, asset allowlist, counterparty allowlist, expiry, revocation) before any Soroban auth entry is signed |
| `@orbit-trust/api` | `apps/api` | DataAgent paid HTTP resource server (`GET /api/v1/paid/research-package/:topic`), replay protection, facilitator `/supported`, MPP `/capabilities`, and receipt query APIs |
| `@orbit-trust/web` | `apps/web` | Dark-first console panel displaying live x402 V2 settlement receipt, Stellar Expert Testnet link, replay rejection status, and honest MPP adapter status |
| PostgreSQL Schema | `infrastructure/database/migrations/0002_agentic_payments.sql` | `payment_intents`, immutable `payment_receipts`, and `payment_reconciliation_events` |

## 3. Authority & Trust Boundaries

1. **Stellar Testnet is authoritative for asset movement.** No payment receipt is issued or marked `CONFIRMED` until `@orbit-trust/stellar-client` independently retrieves `status === 'SUCCESS'` and a positive `ledger` from Soroban RPC (`getTransaction`).
2. **Policy before signature.** `OrbitStellarX402Client` validates x402 version (`2`), scheme (`exact`), network (`stellar:testnet`), approved Testnet asset allowlist, destination format, integer stroop amount, and `evaluateSpendingPolicy(...)` *before* calling `@x402/stellar` to sign a Soroban authorization entry.
3. **Integer-only financial arithmetic.** All monetary quantities are represented as validated positive integer strings (`stroops`, 7 decimals) and `BigInt` internally — zero floating-point math.
4. **Replay protection.** Every submitted `PAYMENT-SIGNATURE` header is SHA-256 hashed (`pay_<hash[:32]>`) and checked against both an in-flight lock and the unique `payment_intents.payment_id` constraint in PostgreSQL. Replaying an identical payment payload returns HTTP `409 Conflict` (`PAYMENT_REPLAY_DETECTED`) without invoking settlement a second time.
5. **Testnet-only safeguard.** Both `OrbitStellarX402Client` and `OrbitStellarX402Facilitator` explicitly reject `stellar:pubnet` (Mainnet) and any unapproved asset contracts.

## 4. Payment State Machine

Implemented in `services/payment-gateway/src/types.ts` with `assertValidPaymentTransition(from, to)`:

`PAYMENT_REQUIRED → POLICY_CHECKED → AUTHORIZATION_REQUESTED → SIGNED → SUBMITTED → VERIFYING → VERIFIED → SETTLING → CONFIRMED → RECEIPT_ISSUED`

Terminal/failure states: `POLICY_DENIED`, `AUTHORIZATION_REJECTED`, `EXPIRED`, `FAILED`, `RECONCILIATION_REQUIRED`, `REFUNDED`. Illegal state jumps throw immediately.
