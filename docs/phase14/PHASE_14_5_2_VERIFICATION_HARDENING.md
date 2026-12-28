# ORBIT TRUST — Phase 14.5.2 Verification Accuracy Hardening

- **Branch:** `fix/phase-14-5-final-judge-polish`
- **Starting Candidate SHA:** `d3542b36125714d6825a6b96513447c408419d6c`
- **Production Baseline:** `81bb9247b858e7868d26abd2c3e96590b44593fe` (`main` & `feat/phase-14-judge-hosting`)
- **Existing PR:** https://github.com/itzsoftwaredevops-sys/orbit-trust/pull/1 (unchanged, open, not merged)
- **Scope:** Local verification engine hardening, API route cache controller, console UI badges/diagnostics, executable regression tests, and release documentation. Zero pushes, merges, redeployments, tags, releases, or blockchain transactions.

## Findings Remediated

1. **14.5.1-01 — RPC Health Accuracy**
   - `apps/dashboard/src/lib/chain-verifier.ts` now enforces all six checks before assigning `VERIFIED_LIVE`: successful RPC response, exact Testnet passphrase match, explicit `healthy` status, positive safe integer `latestLedger` and `oldestLedger` with `oldestLedger <= latestLedger`, consistent `ledgerRetentionWindow`, and positive safe integer `protocolVersion`.
   - Added explicit `NETWORK_UNHEALTHY` state and `UNVERIFIED` malformed-response diagnostics. When RPC is `NETWORK_UNHEALTHY` (reachable with matching Testnet identity and valid boundaries), downstream event/transaction evidence is still retrieved and tagged with `rpcHealthAtCheck` provenance while keeping `stellarRpc.state = 'NETWORK_UNHEALTHY'` and `ok = false`.
2. **14.5.1-02 — Strict Transaction Correlation & Event Validation**
   - Enforced 64-char hex `txHash` normalization, recognized contract allowlist (`ORBIT_CONTRACT_MAP`), per-contract `#[contractevent]` topic allowlist (`CONTRACT_ALLOWED_TOPICS`), `ev.type === 'contract'` (or omitted), `inSuccessfulContractCall !== false`, ledger range containment, and `getTransaction` hash/ledger correlation.
   - Added `LEDGER_MISMATCH` classification for both recent activity (`eventLedger !== verifiedLedger`) and historical milestones (`historicalLedger !== res.ledger`). Historical `historicalLedger` and `expectedLedger` are never overwritten.
3. **14.5.1-03 — Bounded Recent Activity Discovery & Coverage Transparency**
   - Implemented cursor-aware bounded chunked discovery (`chunkLedgerSpan = 10_000`, `maxChunks = 4`, `pageLimit = 50`, `maxPagesPerChunk = 2`, `maxTotalPages = 8`, `maxResults = 6`) with deduplication, strict newest-first ordering, and partial-result preservation on mid-scan error.
   - Exposed `recentActivityMeta` (`searchStartLedger`, `searchEndLedger`, `scannedRanges`, `ledgersScanned`, `pagesFetched`, `maxPagesLimit`, `paginationTruncated`, `completed`, `coveredFullRetentionWindow`, `duplicateEventsSkipped`, `rejectedEventsCount`, `uniqueTransactionsDiscovered`, `emptyStateKind`, `emptyStateMessage`).
   - Replaced ambiguous empty copy with explicit bounded-no-match, full-window-no-match, RPC-unavailable, and discovery-incomplete messages.
4. **14.5.1-04 — Independent Partial Contract-State Verification**
   - Added `parseValidCounterValue` / `parseValidCounter` accepting finite non-negative safe integers (`0` is valid; `null`/`undefined`/`NaN`/negative/non-integer/failed → `null` displayed as `Unavailable`).
   - Replaced `anyVerified` shortcut with independent per-contract status entries (`AgentRegistry`, `TrustEscrow`, `ProofVerifier`), `PARTIALLY_VERIFIED` for 1–2 valid counters, `VERIFIED_CONTRACT_STATE` for 3/3, `LOOKUP_ERROR` for 0/3, and explicit summaries such as `"2 of 3 contract states independently verified."`.
5. **Additional Finding Caught During Live QA — Cache Cooldown Start Timestamp**
   - `createCachedChainVerifier` previously captured `cachedAtMs` before `await runChainVerification(...)`, allowing slow RPC runs (`> 3s`) to expire their cooldown before completing. Updated to record `completedAtMs` after completion and added a slow-async regression assertion to test `25`.

## Verification Summary
- Judge + Phase 14.5.2 executable suite (`guard`, `data`, `hardening`, `phase14-5`): **`42/42` passed** (including all 25 new deterministic executable verifier scenarios + slow-async cooldown check).
- Workspace builds (`shared`, `api-client`, `sdk`, `api`, `dashboard`): **all passed (exit `0`)**.
- `@orbit-trust/sdk` tests: **`4/4` passed**.
- `@orbit-trust/dashboard` `tsc --noEmit` & production `next build` (`ORBIT_JUDGE_MODE=1`): **passed (exit `0`)**.
- `npm run test:ts`: **`19` passed, `0` failed, `2` DB-backed integration tests skipped** (`DATABASE_URL` not set).
- Live read-only Soroban Testnet verification (`2026-12-28T12:14:54.858Z`): `VERIFIED_LIVE` (`healthy`, Protocol `30`, retention `6,366,328–6,487,287`), `3/3` contract states (`AgentRegistry: 9`, `TrustEscrow: 11`, `ProofVerifier: 6`), `34` unique transactions discovered in 1 page (`6,477,288–6,487,287`, `10,000` ledgers, `coveredFullRetentionWindow: false`), `6/6` `VERIFIED_LIVE` with exact `eventLedger === verifiedLedger`, `6/6` `ARCHIVED_OUTSIDE_RPC_WINDOW`.
- Local Chromium CDP QA (`1440×900`, `390×844`, `360×800`): live healthy, manual refresh cooldown badge, partial contract state + ledger mismatches, unhealthy RPC + bounded empty state, RPC unavailable mobile `360×800` — **0 overflows, 0 console errors, 0 page errors, 0 hydration errors**. Screenshots stored outside Git under `%LOCALAPPDATA%\orbit-trust-judge\phase-14-5-2-qa\`.

## Phase 14.5.4 — Exclusive Stellar RPC `endLedger` Boundary Correction (`14.5.3-01`)
- **Defect:** `apps/dashboard/src/lib/chain-verifier.ts` calculated inclusive internal ledger ranges `[chunkStart, chunkEnd]` (`chunkStart = Math.max(oldest, chunkEnd - chunkLedgerSpan + 1)`) but sent `endLedger: chunkEnd` to Stellar RPC `getEvents`, which treats `startLedger` as **inclusive** and `endLedger` as **exclusive**. This silently omitted the final ledger of every queried chunk (e.g., `6486000` and `6476000`) while counting them in `ledgersScanned`.
- **Correction:** Preserved inclusive internal range metadata while sending exclusive `endLedger: chunkEnd + 1` on initial range requests. Preserved omission of `startLedger`/`endLedger` on cursor pagination requests, and added a guard stopping chunk pagination cleanly if a cursor page advances past `chunkEnd` (avoiding spurious rejection or duplication).
- **Live RPC Verification:** Confirmed on `https://soroban-testnet.stellar.org` that `endLedger = latestLedger + 1` is accepted without error (`TEST1: 34 events, no error`), single-ledger query `6486188..6486188` returns `0` events, and `6486188..6486189` returns `1` event (`6486188`).
- **Regression Coverage:** Updated existing event mocks in `scripts/judge/phase14-5.test.mjs` to enforce `ev.ledger >= startLedger && ev.ledger < endLedger`, and added tests `26`–`29` (mandatory 4-event fixture `[6486000, 6485999, 6476000, 6475999]`, oldest available ledger, single-ledger window, and cursor pagination without ledger bounds). All **`46/46`** judge/verifier tests pass.
- **Before/After Reproduction:** Unmodified `ca1b0bf` discovered only `[6485999, 6475999]` (`uniqueTransactionsDiscovered: 2`). Fixed code discovers all four `[6486000, 6485999, 6476000, 6475999]` (`uniqueTransactionsDiscovered: 4`, `duplicateEventsSkipped: 0`, `ledgersScanned: 20000`).
