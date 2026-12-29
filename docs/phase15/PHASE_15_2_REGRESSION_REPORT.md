# Phase 15.2 — Regression & Verification Report

## Automated Build & Test Results

Executed locally inside `C:\Users\HP\orbit-trust-phase15` under a sanitized environment (no `DATABASE_URL`, no secrets):

| Command / Suite | Result | Details |
| --- | --- | --- |
| `npm.cmd run build --workspace=@orbit-trust/dashboard` | **PASS** | Next.js `15.5.31` compiled cleanly in `13.6s` (after `10ab455`); all static and dynamic routes built. |
| `npm.cmd run typecheck --workspace=@orbit-trust/dashboard` | **PASS** | `tsc --noEmit` exited `0` (after `05346d8` and `10ab455`). |
| `node --test scripts/judge/*.test.mjs` | **PASS** | **`86/86` passed**, `0` failed, `0` skipped (`46` existing + `40` new `phase15-2.test.mjs`). |
| `npm.cmd test --workspace=@orbit-trust/sdk` | **PASS** | **`4/4` passed**, `0` failed. |
| `npm.cmd run test:ts` | **PASS (with 2 expected skips)** | **`20` passed, `0` failed, `2` skipped** (`DATABASE_URL not set` in `@orbit-trust/api` and `@orbit-trust/event-indexer`). |

*Note:* `scripts/judge/phase14-5.test.mjs` line ~200 was updated in `94f8838` to verify `WalletSelectorModal.tsx` delegates missing-balance fallback copy to `wallet-display.ts` (`display.xlmDisplay` + `Balance unavailable`).

## Interactive Browser QA

- **Full 110-view sweep (`qa-phase15-2.mjs`):** All 11 routes × 10 viewports HTTP 200, 0 overflows, 0 clipped Connect buttons, 0 overlaps, 0 console/page/hydration errors, 0 unsolicited write/Friendbot calls.
- **Walkthrough & dialogs:** 7/7 homepage walkthrough stages with `Verify` anchor; guided tour opens, advances via keyboard, and closes on `Escape`; wallet selector opens and dismisses cleanly on `Escape` (no connection or signing executed).
- **Developers page:** `Local Development` tab (`127.0.0.1:4000`), clipboard-denied fallback (`Copy unavailable`), and copy confirmation (`Copied`) all passed.
- **`/login` redirect:** Redirected cleanly to `http://127.0.0.1:3316/` in judge mode.
- **Targeted re-check (`qa-recheck.mjs` after `10ab455`):**
  - `MobileDrawer`: `expanded: "false" → "true" → "false"`, `closeFocusedOnOpen: true`, `focusRestored: true`.
  - Failure fixture (`Fetch.failRequest` on `/api/verify-chain`): settled in `313ms`, rendered `"Probe failed: Failed to fetch"` and `"Evidence unavailable"` across all 6 milestone badges with retry button enabled.
  - Recovery after re-enabling network: settled in `13,265ms`, rendered live RPC status `Verified Live` / `healthy` / `Protocol 30 · Testnet` / ledger `6,508,467` / `443ms`.

## Read-Only Public Production Checks & Known Workstation Limitation

Checked `2026-12-29T17:22:00Z` without mutating production:

| Endpoint | Result |
| --- | --- |
| `https://orbit-trust.xyz/` | `HTTP 200` (`108,575` bytes) |
| `https://orbit-trust.xyz/developers` | `HTTP 200` (`46,832` bytes) |
| `https://orbit-trust.xyz/api/verify-chain` | `HTTP 200` — `ok: true`, `degraded: false`, `latestLedger: 6508251`, `protocolVersion: 30`, `apiStack.reachable: true`, `database: "connected"`, `contractCount: 5`, `indexedEvents: 47`, `confirmedReputationRecords: 3`, `latencyMs: 187` |
| `https://api.orbit-trust.xyz/ready` (direct workstation) | Timed out (known ISP path limitation) |
| `node scripts/judge/smoke.mjs https://api.orbit-trust.xyz http://127.0.0.1:3316` | Exited `1` with `UND_ERR_CONNECT_TIMEOUT` to `216.24.57.16:443` (same workstation ISP path limitation; local `/api/verify-chain` returned `degraded: true`, `apiStack.reachable: false`, `stellarRpc.state: "VERIFIED_LIVE"`) |

## Artifacts Outside Git

Screenshots, JSON reports, and `gallery.html` are stored outside the repository under `%LOCALAPPDATA%\orbit-trust-judge\phase-15-2-qa\`.
