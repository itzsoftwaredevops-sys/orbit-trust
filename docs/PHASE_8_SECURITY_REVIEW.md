# ORBIT TRUST — Phase 8 Security Review

> **Scope:** Internal engineering security review of `apps/dashboard`, `packages/api-client`, and `packages/sdk`. This is not an external third-party audit.

| ID | Area | Finding / Control | Severity | Status |
|---|---|---|---|---|
| SEC-801 | Dashboard Supply Chain | Initial `next@15.3.3` flagged CVE-2025-66478 during `npm install`. | High | **Resolved** — Upgraded immediately to patched `next@15.5.31`. |
| SEC-802 | Browser Secret Isolation | Verified zero `S[A-Z2-7]{55}` patterns in SSR HTML across all 11 routes and zero Node-only imports in `@orbit-trust/sdk/browser`. | High | **Verified Pass** |
| SEC-803 | Session Cookie Handling | `/api/auth/login` sets `HttpOnly`, `SameSite=Lax`, `Secure` (in production) cookies; `localStorage` is never used for session tokens. Invalid credentials return `401` with no `Set-Cookie`. | High | **Verified Pass** |
| SEC-804 | HTTP Security Headers | `next.config.ts` enforces `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `poweredByHeader: false`. Verified live in full-stack test. | Medium | **Verified Pass** |
| SEC-805 | Financial Mutation Retry Safety | `OrbitHttpClient` forbids auto-retry on `isFinancialMutation: true` and throws `SettlementUnknownError` on timeout. Verified in `packages/sdk/src/sdk.test.ts`. | High | **Verified Pass** |
| SEC-806 | Error & Log Redaction | `redactSensitiveString` / `redactSensitiveObject` scrub Stellar seeds, Bearer tokens, and secret keys from errors and logs. Verified in `sdk.test.ts`. | High | **Verified Pass** |
| SEC-807 | Explorer URL Injection | `StellarExplorerLink` strictly validates 64-hex tx hashes and 56-char `C...` contract IDs before rendering external links. | Low | **Verified Pass** |
