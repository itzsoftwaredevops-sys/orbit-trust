# Phase 15.2 — Accessibility & Responsive QA

> **Honest Disclosure:** Automated DOM checks and targeted Chromium QA do **not** constitute formal or complete WCAG 2.2 AA certification. Full compliance requires independent manual screen-reader audits (NVDA/JAWS/VoiceOver), cognitive testing, and third-party assistive technology review.

## Improvements Implemented (`97ceef0`, `10ab455`)

- Added `.skip-link` (`Skip to main content`) and focusable `main#main-content` (`tabIndex={-1}`) in both landing and workspace shells (`AppFrame.tsx`, `globals.css`).
- Added `aria-controls="mobile-navigation-drawer"` alongside `aria-expanded={drawerOpen}` on both mobile drawer triggers, sized triggers and close button to `40x40px`, and added explicit `env(safe-area-inset-left/right)` header padding.
- Updated `MobileDrawer` (`NavLinks.tsx`) to:
  - use `id="mobile-navigation-drawer"`, `role="dialog"`, `aria-modal="true"`, and `aria-current="page"` on active links;
  - move focus to the close button on open and auto-close on route change;
  - stabilize `onClose` via ref so unrelated parent re-renders do not steal focus;
  - **restore focus to the invoking trigger button on Escape/close** (defect caught by `qa-phase15-2.mjs` and fixed in `10ab455`, verified `focusRestored: true` in `qa-recheck.mjs`).
- Added `prefers-reduced-motion` awareness in CSS and `EvidenceJumpLink`.

## Targeted Browser QA Results

- **Matrix:** `11` routes × `10` viewports (`320x568`, `360x800`, `375x812`, `390x844`, `412x915`, `768x1024`, `1024x768`, `1366x768`, `1440x900`, `1920x1080`) = **`110` combinations**
  - Overflow failures: **`0`**
  - Clipped Connect buttons: **`0`**
  - Brand overlaps: **`0`**
  - Non-200 HTTP responses: **`0`**
  - Console errors / page errors / hydration warnings: **`0` / `0` / `0`**
  - Unsolicited write / Friendbot / login requests: **`0`**
- **200% Zoom equivalent (`720x450`, DPR 2):** `scrollWidth: 705`, `clientWidth: 705`, `overflow: false`.
- **Reduced motion:** `matchMedia('(prefers-reduced-motion: reduce)').matches === true`.
- **Landmarks:** `hasSkipLink: true`, `hasMainLandmark: true`.
- **Mobile drawer re-check (`10ab455`):** `expanded: "false" → "true" → "false"`, `linkCount: 11`, `closeFocusedOnOpen: true`, `focusRestored: true` (`BUTTON`, `aria-label="Open navigation menu"`).
- **Sampled Contrast Ratios (home page):**
  - `h1`: **`13.47:1`**
  - `.intro p`: **`6.5:1`**
  - `.intro-links a`: **`14.52:1`**
  - `.walk-heading h2`: **`17.16:1`**
  - `.step-detail p`: **`11.0:1`**
  - `nav a`: **`8.34:1`**

## Remaining Known Accessibility Limitations

- Full manual screen-reader walkthrough (NVDA, VoiceOver, TalkBack) has not yet been performed.
- No third-party automated axe-core/WAVE certification run was executed in this local-only phase.
- Connected-wallet interactive forms (Freighter/Testnet Demo Wallet signing flows) were intentionally not exercised with real keys or Friendbot funding.
