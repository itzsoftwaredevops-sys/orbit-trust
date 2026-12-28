# ORBIT TRUST — Phase 14.5 Baseline Audit

- **Date:** 2026-12-28
- **Repository:** `C:\Users\HP\orbit-trust` (`https://github.com/itzsoftwaredevops-sys/orbit-trust`)
- **Baseline Branch:** `main` (matched `origin/main` and `origin/feat/phase-14-judge-hosting`)
- **Baseline Commit:** `81bb9247b858e7868d26abd2c3e96590b44593fe`
- **Feature Branch:** `fix/phase-14-5-final-judge-polish`
- **Node / npm:** `v24.19.0` / `11.17.0`
- **Latest Tags:** `v1.0.0-rc.2`, `v1.0.0-rc.1`
- **Preserved Untracked Work:** `docs/phase13/` (untouched and unstaged)

## Public Route Baseline (`https://orbit-trust.xyz`)
All 11 routes returned HTTP `200`: `/`, `/agents`, `/policies`, `/agreements`, `/defi`, `/payments`, `/proofs`, `/reputation`, `/transactions`, `/developers`, `/settings`.

## Verified Findings Before Remediation
1. **Onboarding Friction:** `SpotlightTour.tsx` launched automatically on first visit starting with wallet connection.
2. **Developer Portal:** `developers/page.tsx` used `http://127.0.0.1:4000/api/v1` and referenced undefined `agentIdHex`. `@orbit-trust/sdk@0.8.0-rc.1` returned HTTP `404` on the public npm registry.
3. **Testnet Disclosures:** Multiple UI files contained `"10,000 free XLM"` / `"free Stellar Testnet XLM"` copy and `'10000.0000000'` balance fallbacks in `WalletContext.tsx`.
4. **Live Verification:** All 6 flagship `2026-12-16` milestones (`6278648`–`6279977`) were outside the rolling Soroban RPC retention window (`6365490`–`6486449`), while 34 recent live ORBIT TRUST contract events existed inside the current window (`6484107`–`6486188`).
