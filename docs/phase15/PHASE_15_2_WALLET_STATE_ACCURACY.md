# Phase 15.2 — Wallet State Accuracy & Integrity

**Commits:** `e094dc1`, `05346d8`, `94f8838`

## Defects Identified

1. **Disconnected USDC `Auto-Created` badge:** On `/defi`, `LiveDefiWorkbench.tsx` previously rendered `Auto-Created` when disconnected or when trustline status had not been queried.
2. **Zero-coalescing missing balances:** Missing or unavailable XLM/USDC balances could render as `0` / `0.00 avail`, conflating unavailable data with a verified zero balance.
3. **Async race conditions:** Rapid connect/disconnect/account-switch or unmount sequences lacked a monotonic request guard to discard stale balance/trustline responses.
4. **Declaration-order build defect (caught and fixed in `05346d8`):** `trustlineDisclosure` referenced `direction` before its `useState` declaration; moved directly below `useState`.

## Changes Implemented

- Added zero-React pure utility module [wallet-display.ts](../../apps/dashboard/src/lib/wallet-display.ts) (`363` lines):
  - `parseSafeDecimal`, `formatSafeDecimalValue`, `formatDecimalAsset`, BigInt-safe `formatStroopsToXlm`, `formatOptionalInteger`
  - `resolveWalletDisplayState` separating `disconnected`, `connecting`, `loading`, `unavailable`, `wrong_network`, and `confirmed` asset states
  - `getTrustlineDisclosure` reporting prospective-only copy (never claiming a trustline is active or auto-created before confirmation)
  - `createAsyncStateGuard` providing monotonic token invalidation on disconnect, account switch, and unmount
  - `getTxLifecycleLabel` distinguishing confirmed, historical, and failed states
- Updated `WalletContext.tsx` to track explicit `connectionStatus`, `balanceStatus`, `trustlineStatus`, and `balanceError`, reset balances immediately on disconnect/switch, invalidate in-flight guards, and dispose on unmount.
- Updated `LiveDefiWorkbench.tsx`, `WalletBar.tsx`, `WalletSelectorModal.tsx`, and `LiveReputationLookup.tsx` to consume the shared display state helpers, expose retry buttons and `aria-live="polite"` status announcements, and gate submissions on `walletDisplay.canTransact`.

## Runtime Verification (`/defi`, disconnected)

From Chromium QA (`qa-phase15-2.mjs`):

```json
{
  "hasConnectWalletToCheck": true,
  "hasNotConnected": true,
  "hasAutoCreated": false,
  "hasZeroAvail": false,
  "hasTrustlineActive": false
}
```

Verified visually against Phase 15.1 baseline captures (`p15-1-defi-mobile.png` and `p15-1-defi-desktop.png`).
