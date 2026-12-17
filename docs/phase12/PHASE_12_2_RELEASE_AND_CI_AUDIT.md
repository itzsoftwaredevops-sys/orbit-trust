# ORBIT TRUST — Phase 12.2 Release History & CI Audit

- **Audit Scope:** GitHub Releases (`v1.0.0-rc.1`, `v1.0.0-rc.2`), Git tag-to-commit integrity, and GitHub Actions CI runs.
- **Audit Date/Time:** `2026-12-17T12:32:00+01:00` (CET)
- **Baseline:** `main` = `origin/main` = `v1.0.0-rc.2^{}` = `9578601582db2521f60ed2cff191e5594124e11c`.
- **Classification:** **PASS**

## Release History Verification (`gh release list` & `gh release view`)
| Release | Tag Target (Peeled SHA) | Status | Published At | Notes Accuracy |
| :--- | :--- | :--- | :--- | :--- |
| `ORBIT TRUST v1.0.0-rc.1` | `86f19ccd93bc3f6d782a5c8e5d9bbdce8fb443aa` | Pre-release (non-draft) | `2026-12-17T00:49:56Z` | **PASS** — Preserves historical RC1 record and directs readers to `v1.0.0-rc.2`. |
| `ORBIT TRUST v1.0.0-rc.2` | `9578601582db2521f60ed2cff191e5594124e11c` | Pre-release (non-draft, latest) | `2026-12-17T05:30:10Z` | **PASS** — Accurately documents `P11-001` remediation (Ledgers `6279249`, `6279251`, `6279253`), known limitations, and non-production status. |

## GitHub Actions CI Verification (`gh run list`)
- **Run `49981876838` (`2026-12-17T05:13:13Z`):** Triggered by push of `9578601582db2521f60ed2cff191e5594124e11c` (`v1.0.0-rc.2`) on `main` — **`completed / success` in `58s`** (publicly visible).
- **Test Reproducibility Distinction:**
  - *CI-passing & publicly reproducible without DB:* Rust `fmt`, `clippy -- -D warnings`, `cargo test --workspace` (38 tests), `stellar contract build`, `npm run typecheck`, `npm run build:ts`, SDK/unit tests.
  - *Locally reproducible with local PostgreSQL + Testnet RPC:* Fastify API DB integration, 5-contract event indexer replay, Next.js full-stack integration, and runnable SDK examples.
