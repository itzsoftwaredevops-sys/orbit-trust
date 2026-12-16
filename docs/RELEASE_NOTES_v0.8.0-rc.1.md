# ORBIT TRUST — Release Notes `v0.8.0-rc.1`

**Phase:** Phase 8 — Next.js 15 Dashboard, TypeScript SDK & Full-Stack Developer Experience  
**Network:** Stellar Testnet (`Test SDF Network ; September 2015`, Protocol `30`)  
**Release Type:** Local Release Candidate (`v0.8.0-rc.1` — NOT pushed to GitHub; NOT published to npm; NOT deployed to Mainnet)

## Highlights

- **Next.js `15.5.31` App Router Dashboard (`apps/dashboard`):**
  - Built on CVE-patched `next@15.5.31` (resolving CVE-2025-66478), `react@19.1.0`, `tailwindcss@4.1.8`, and `lucide-react@0.511.0`.
  - Dark-first infrastructure design system (`AppShell`, `PageHeader`, `Card`, `MetricCard`, `Badge`, `EmptyState`, validated `StellarExplorerLink`).
  - 13 production routes: Overview (`/`), Agents (`/agents`), Policies (`/policies`), Agreements & Escrow (`/agreements`), Agentic Payments (`/payments`), Cryptographic Proofs (`/proofs`), Reputation & Leaderboard (`/reputation`), Transactions (`/transactions`), Developer Portal (`/developers`), Settings (`/settings`), and `HttpOnly` cookie Auth (`/login`, `/api/auth/login`, `/api/auth/logout`).
  - Enforces security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`) and zero secret leakage in SSR HTML.
- **Public-Quality TypeScript SDK (`@orbit-trust/sdk@0.8.0-rc.1`) & `@orbit-trust/api-client`:**
  - Clean ESM exports: `.`, `./browser` (zero Node-only imports), `./server` (`createOrbitTrustFromEnv`), and `./types`.
  - 12 typed domain modules (`auth`, `agents`, `policies`, `agreements`, `escrows`, `payments`, `receipts`, `proofs`, `reputation`, `transactions`, `network`, `health`).
  - 12-class error hierarchy, automatic secret redaction, safe GET-only retries, `Idempotency-Key` support, and `SettlementUnknownError` timeout guard on financial mutations.
  - `npm pack --dry-run` verified: `8.4 kB` tarball (`orbit-trust-sdk-0.8.0-rc.1.tgz`, 22 files, zero test files or secrets).
- **Runnable Examples (`examples/`):**
  - `basic-agent`, `paid-http-service`, and `reputation-verification` verified live against PostgreSQL + Stellar Testnet RPC via `scripts/run-phase8-sdk-examples.mjs`.
