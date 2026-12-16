# ORBIT TRUST — Release Notes `v0.6.0-rc.1`

**Phase:** Phase 6 — Agentic Payments, x402 V2, Stellar Payment Adapter, MPP Compatibility & Verifiable Payment Receipts  
**Network:** Stellar Testnet (`Test SDF Network ; September 2015`, Protocol `30`)  
**Release Type:** Local Release Candidate (`v0.6.0-rc.1` — NOT pushed to GitHub; NOT deployed to Mainnet)

## Highlights

- **Official x402 V2 Stellar Integration (`@x402/core@2.34.0` & `@x402/stellar@2.34.0`):**
  - Implemented `services/payment-gateway` (`@orbit-trust/payment-gateway`) with a 16-state payment state machine (`PAYMENT_TRANSITIONS`, `assertValidPaymentTransition`), `OrbitStellarX402Client`, self-hosted Testnet `OrbitStellarX402Facilitator` (`areFeesSponsored: true`), `MppProtocolAdapter`, and `issueAndPersistVerifiedReceipt`.
  - Policy-gated Soroban authorization signing: `OrbitStellarX402Client` validates x402 version (`2`), scheme (`exact`), network (`stellar:testnet`), SEP-41 asset allowlist, destination format, integer stroop amount, and `@orbit-trust/policy-engine` limits *before* signing any Soroban auth entry.
- **DataAgent Paid HTTP Resource Server (`apps/api`):**
  - Added `GET /api/v1/paid/research-package/:topic` returning genuine HTTP `402 Payment Required` with official `PAYMENT-REQUIRED` header when unpaid (zero resource leakage), settling via `OrbitStellarX402Facilitator` on `PAYMENT-SIGNATURE`, returning `PAYMENT-RESPONSE` + deterministic synthetic research package + immutable RPC-verified receipt, and rejecting replays with HTTP `409 Conflict` (`PAYMENT_REPLAY_DETECTED`).
  - Added `GET /api/v1/x402/supported`, `GET /api/v1/mpp/capabilities`, `GET /api/v1/payments/protocols`, `GET /api/v1/payments/receipts`, `GET /api/v1/payments/receipts/:receiptId`, `GET /api/v1/payments/intents`, and `GET /api/v1/payments/demo-evidence`.
- **PostgreSQL Payment Persistence (`0002_agentic_payments`):**
  - Added reversible SQL migration creating `payment_intents`, immutable `payment_receipts`, and `payment_reconciliation_events` (checksum `527a9f6beece2e498bb4c6cc2a855a872156b13690c59d579dfed3cf55e7a97e`).
  - Normalized `\r\n -> \n` in `scripts/db-migrate.mjs` for cross-platform Windows/Linux migration checksum determinism.
- **Live Stellar Testnet Settlement Evidence (`deployments/testnet/phase6-payment-evidence.json`):**
  - Settled `0.5 XLM` (`5,000,000` stroops) via native Testnet XLM SAC (`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`) from `ResearchBot` (`GBNBIL...BTXK`) to `DataAgent` (`GCSF26...UHG3`).
  - Transaction Hash: `238d97d6a7b75064b3575d4a13d12c8d57d0dc915365dededd141e00c51840aa` (Ledger `6279526`, Receipt `rcpt_32c8d1860fb404c57eaf1381e8fc67c9`).
  - Verified identical `PAYMENT-SIGNATURE` replay rejected with HTTP `409` (`PAYMENT_REPLAY_DETECTED`).
- **Honest MPP Compatibility (`MppProtocolAdapter`):**
  - Implemented authentic `WWW-Authenticate: Payment` / `Authorization: Payment` / `Payment-Receipt` header formatting, parsing, and challenge/expiry/binding validation while truthfully reporting `stellarMethodSupported: false` (`ADAPTER_READY_AWAITING_STELLAR_METHOD_SPEC`).
- **Console Visibility (`apps/web`):**
  - Added live **Agentic Payments — x402 V2 Live Stellar Testnet** and **MPP Compatibility** panels to the dark-first dashboard.

## Known Limitations

- `ReputationRegistry` remains a minimal scaffold deferred to Phase 7.
- Live Stellar MPP settlement is not supported (`stellarMethodSupported: false`) pending an official Stellar MPP method specification; live Stellar HTTP payments use official `@x402/stellar@2.34.0` (x402 V2).
- All transactions and configurations are strictly **Stellar Testnet** (`Protocol 30`); Mainnet is explicitly rejected.
