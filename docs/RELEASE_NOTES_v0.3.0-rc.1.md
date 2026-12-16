# Release Notes — ORBIT TRUST `v0.3.0-rc.1` (Phase 3 Backend, PostgreSQL & Event Indexer)

**Date:** 2026-12-16
**Tag:** `v0.3.0-rc.1` (local annotated tag — not pushed or published to GitHub)
**Phase 2 Baseline:** `88ed1abc869997f1f1ef88b9a14d86e38b6077fd` (`v0.2.0-rc.1`)

## Highlights

- **PostgreSQL 13-Entity Relational Schema (`infrastructure/database/migrations/0001_initial_schema.sql`):** Normalized schema covering `users`, `sessions`, `wallet_accounts`, `agents`, `agent_keys`, `policies`, `agreements`, `escrows`, `evidence`, `transactions`, `contract_events`, `indexer_cursors`, `audit_events`, plus `idempotency_keys` and checksum-verified `schema_migrations`, with reversible `.down.sql` rollback and dev seed (`scripts/db-seed.mjs`).
- **Live Stellar Testnet Event Indexer (`services/event-indexer`):** Retrieves real Soroban RPC events from `AgentRegistry`, `PolicyManager`, and `TrustEscrow`, verifies transaction hashes via `getTransaction`, enforces deterministic `UNIQUE (event_uid)` deduplication, and advances `indexer_cursors` atomically inside PostgreSQL transactions.
- **Fastify v1 REST API (`apps/api`):** Complete versioned `/api/v1` API with `scrypt` authentication, hashed sessions, object-level authorization (BOLA), `Idempotency-Key` replay caching, rate limiting, Helmet/CORS, audit logging, OpenAPI 3.0.3 (`/docs`, `/docs/json`), and live Stellar Testnet verification endpoints.

## Known Limitations

- Local workstation validation ran against native PostgreSQL 19 (isolated `.local-pgdata` on port `5433`) rather than Docker Desktop to conserve disk space (`6.98 GB` free on `C:`); `docker-compose.yml` is provided for standard PostgreSQL 16 Docker hosts.
- Autonomous buyer/provider demo agents (Phase 4), cryptographic proof/ZK verification (Phase 5), agentic payments (Phase 6), reputation (Phase 7), and web dashboard (Phase 8) remain scheduled for their respective phases.
