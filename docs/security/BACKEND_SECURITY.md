# ORBIT TRUST — Backend Security Architecture (Phase 3)

## 1. Authoritative Trust Boundary

- **On-Chain Authority:** Stellar Soroban contracts (`AgentRegistry`, `PolicyManager`, `TrustEscrow`) are the sole financial authority.
- **Database Role:** PostgreSQL is an application database, query index, and audit log. API mutations create `PENDING` / `AWAITING_SIGNATURE` records and **never** mark on-chain financial settlement `CONFIRMED` without Soroban RPC verification.

## 2. Implemented Security Controls (`apps/api`)

| Control | Implementation |
| :--- | :--- |
| Password Security | `node:crypto` `scryptSync` with per-user 16-byte random salt + `timingSafeEqual` verification; plaintext passwords never stored |
| Session Security | 32-byte CSPRNG bearer tokens; only SHA-256 hashes stored in `sessions`; revocation supported via `POST /api/v1/auth/logout` |
| Object-Level Authorization (BOLA) | Every mutating endpoint on agents, policies, and agreements verifies `record.user_id === request.authUser.id` (or `admin` role), returning `403 Forbidden` and logging to `audit_events` |
| Input Validation & SQLi Protection | Strict Zod schemas on params/query/body + 100% parameterized `pg` queries (`$1, $2...`) |
| HTTP Hardening | `@fastify/helmet`, configurable `@fastify/cors`, `@fastify/rate-limit` (default 100 req/min), 256 KB body limit, `x-request-id` correlation headers |
| Error Sanitization | Centralized Fastify error handler strips internal stack traces and DB details on 5xx responses |
| Idempotency | `Idempotency-Key` header hashed with `(userId, method, path, key)` and cached in `idempotency_keys` (24h TTL) |
| Audit Trail | Security-relevant auth and authorization decisions persisted to `audit_events` |
| Secret Hygiene | Testnet-only enforcement (`assertTestnetOnly`), secret-redacting logger, zero secrets in repo or API responses |
