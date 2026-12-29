# ORBIT TRUST v1.0.0-rc.4 — Premium Dashboard Experience, Wallet State Accuracy & Accessible Agent Exploration

> **STATUS: DRAFT — NOT YET PUBLISHED**
>
> This draft describes local candidate work on branch `fix/phase-15-2-final-ux-refinement`. No `v1.0.0-rc.4` tag or GitHub release has been created or published. The current live published release remains [`v1.0.0-rc.3`](https://github.com/itzsoftwaredevops-sys/orbit-trust/releases/tag/v1.0.0-rc.3) (`e59581889dddf90c589ab1e15d91fbdad47355bf`).

## Highlights

- **Accurate Wallet & Asset States:** Eliminated the misleading disconnected `Auto-Created` USDC trustline badge and zero-coalesced missing balances. A new shared display helper (`wallet-display.ts`) distinguishes `disconnected`, `connecting`, `loading`, `unavailable`, `wrong_network`, and `confirmed` asset states, uses BigInt-safe stroop formatting, adds retry controls and `aria-live="polite"` announcements, and guards async balance/trustline requests against stale race conditions on disconnect, account switch, wrong-network detection, or unmount.
- **Direction-Aware Swap Readiness (Phase 15.3.1 · Finding `15.3-01`):** Added `compareSafeDecimals`, `evaluateSwapReadiness`, and `runGuardedSwapPreparation` to `wallet-display.ts` and removed boolean `!hasUsdcTrustline` gating from `LiveDefiWorkbench.tsx`. Unknown, loading, idle, and failed trustline lookups block swap preparation with retry controls; `addTrustline` is set only for `XLM_TO_USDC` when absence is explicitly confirmed (`'missing'`). `USDC_TO_XLM` requires a confirmed active trustline and sufficient loaded USDC balance while preserving legitimate `0.00` balances.
- **Quotation Integrity & Single-Snapshot Preparation (Phase 15.3.3 · Finding `15.3.2-01`):** Added `canonicalizeStellarDecimal`, `decimalToStroops`, `stroopsToDecimal`, `parseSlippageBps`, BigInt floor-rounded `calculateMinReceived`, `isValidSdexPath`, `validateSwapQuote`, and `evaluateSwapPolicyCap` to `wallet-display.ts`, plus the framework-agnostic `createDefiSwapController` (`defi-swap-controller.ts`) with synchronous quote invalidation on input/direction change, `AbortController` cancellation, monotonic `requestId` gating, `30s` quote expiry tracking, and a synchronous duplicate-submission lock. `LiveDefiWorkbench.tsx` now binds submit button, form handler, and guarded preparation callback to one verified, unexpired snapshot with exact 7-decimal Stellar precision and slippage bounds `(0, 50]`.
- **Wallet-Free Exploration:** Added accessible, reduced-motion-aware `EvidenceJumpLink` shortcuts and focusable anchors across `/agents`, `/policies`, `/agreements`, `/defi`, `/payments`, `/proofs`, `/reputation`, and `/transactions` so visitors can inspect historical Stellar Testnet evidence without connecting a wallet.
- **Mobile & Accessibility Refinement:** Tightened `320px` mobile header geometry (zero clipping/overlap across `110` route/viewport checks), added skip navigation and focusable `main#main-content`, added `aria-controls`/`aria-expanded` on mobile drawer triggers, stabilized drawer focus management with **focus restoration on Escape/close**, removed decorative neon glow shadows, and clarified conditional USDC trustline inclusion in the guided tour.
- **Brand Alignment:** Aligned dashboard metadata and root `README.md` positioning with *"Give agents a budget. Keep control."* while keeping Testnet-only and historical-snapshot disclosures prominent.

## Verification Summary (Local Candidate)

- Dashboard build (`next build`): PASS
- Dashboard typecheck (`tsc --noEmit`): PASS
- Judge & regression tests (`scripts/judge/*.test.mjs`): `132/132` PASS (`104` untouched existing + `28` new Phase 15.3.3 quotation-integrity & real TSX integration tests)
- TypeScript SDK tests: `4/4` PASS
- Workspace `npm run test:ts`: `20` PASS, `0` FAIL, `2` SKIPPED (`DATABASE_URL` unset in sanitized env)
- Chromium QA: `110/110` route/viewport checks (`0` overflow, `0` clipped Connect, `0` brand overlaps, `0` console/page/hydration errors)

## Unchanged Infrastructure

No changes were made to Soroban smart contracts, the Fastify API, PostgreSQL schema/snapshot data, `@orbit-trust/sdk`, `chain-verifier.ts`, `package-lock.json`, or deployed cloud services.

## Known Limitations

- Automated/targeted browser QA does not constitute full WCAG 2.2 AA certification.
- Live blockchain execution operates strictly on **Stellar Testnet (Protocol 30)**; historical indexed snapshots are dated `2026-12-16`.
- A public walkthrough video URL is not yet attached to this draft.
