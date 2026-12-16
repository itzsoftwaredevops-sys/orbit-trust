# ORBIT TRUST — REST API Reference (`/api/v1`)

Interactive OpenAPI 3.0.3 documentation is served automatically by `@orbit-trust/api` at:
- Swagger UI: `GET /docs`
- OpenAPI JSON: `GET /docs/json`

## Endpoint Groups

### Health & Indexer
- `GET /health` | `GET /api/v1/health` — liveness probe
- `GET /ready` — PostgreSQL readiness probe (`SELECT 1`)
- `GET /api/v1/indexer/status` — indexed event totals and per-contract cursor health
- `GET /api/v1/indexer/cursor` — per-contract `last_processed_ledger` and `last_paging_token`

### Authentication (Bearer Session Tokens)
- `POST /api/v1/auth/register` — create account (`scrypt` password hash) and issue session token
- `POST /api/v1/auth/login` — verify credentials and issue session token
- `POST /api/v1/auth/logout` — revoke active session (auth required)
- `GET /api/v1/auth/me` — retrieve authenticated user profile (auth required)

### Agents
- `POST /api/v1/agents` — create pending agent + `AWAITING_SIGNATURE` transaction intent (auth + `Idempotency-Key` supported)
- `GET /api/v1/agents?limit=20&offset=0&status=ACTIVE` — paginated agent listing
- `GET /api/v1/agents/:id` — agent details
- `PATCH /api/v1/agents/:id` — update metadata (owner-only BOLA check)
- `GET /api/v1/agents/:id/history` — key history + indexed `AgentRegistry` events
- `GET /api/v1/agents/:id/transactions` — agent transaction intents

### Policies
- `POST /api/v1/agents/:id/policies` — create spending policy (owner-only)
- `GET /api/v1/agents/:id/policies` — list agent policies
- `GET /api/v1/policies/:id` — policy details
- `PATCH /api/v1/policies/:id` — update limits/expiry (owner-only; rejects revoked)
- `POST /api/v1/policies/:id/revoke` — revoke policy (owner-only)
- `POST /api/v1/policies/:id/check` — off-chain pre-flight policy check (authoritative check remains on-chain)

### Agreements & Escrows
- `POST /api/v1/agreements` — create agreement + 1:1 escrow + `AWAITING_SIGNATURE` tx intent (auth + `Idempotency-Key`)
- `GET /api/v1/agreements?limit=20&offset=0&state=...` — paginated agreements
- `GET /api/v1/agreements/:id` — agreement details
- `POST /api/v1/agreements/:id/{fund,start,evidence,approve,dispute,resolve}` — create lifecycle `AWAITING_SIGNATURE` tx intent (owner-only; never fakes `CONFIRMED`)
- `GET /api/v1/escrows/:id` | `GET /api/v1/escrows/:id/history` — escrow accounting and event history

### Blockchain & Events (Live Stellar Testnet RPC + Indexed PostgreSQL)
- `GET /api/v1/network` — live Soroban RPC health, latest ledger, Protocol 30, native XLM SAC
- `GET /api/v1/contracts` — deployed Testnet contract registry
- `GET /api/v1/transactions` — paginated application transaction records
- `GET /api/v1/transactions/:hash` — live Soroban RPC `getTransaction` verification
- `GET /api/v1/events?contractName=&eventType=&limit=20&offset=0` — indexed Soroban contract events
- `GET /api/v1/events/:id` — single indexed contract event
