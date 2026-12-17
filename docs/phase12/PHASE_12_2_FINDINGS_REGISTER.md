# ORBIT TRUST — Phase 12.2 Findings Register

- **Audit Date/Time:** `2026-12-17T12:32:00+01:00` (CET)
- **Baseline:** `v1.0.0-rc.2` (`9578601582db2521f60ed2cff191e5594124e11c`)

| ID | Severity | Description | Evidence | Judge Impact | Recommended Action | Blocks Submission? |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **P12-001** | **LOW** | GitHub repository About `description` (`""`) and `repositoryTopics` (`null`) are empty. | `gh repo view itzsoftwaredevops-sys/orbit-trust --json description,repositoryTopics` | Slight loss of first-glance polish on GitHub landing header (README itself is complete). | Add a 1-sentence description and topics (`stellar`, `soroban`, `ai-agents`, `x402`, `zero-knowledge`, `ml-dsa`) via GitHub UI settings. | **No** |
| **P12-002** | **LOW** | `README.md` line 7 still displays `Release Candidate: v1.0.0-rc.1` while `v1.0.0-rc.2` is the latest published GitHub pre-release. | `README.md:7` vs. `gh release list` (`v1.0.0-rc.2` published `2026-12-17T05:30:10Z`). | Minor version-label mismatch; all hashes and links in `README.md` already match `v1.0.0-rc.2`. | Update line 7 to `v1.0.0-rc.2` only if a subsequent docs commit is authorized. | **No** |
| **P12-003** | **INFORMATIONAL** | Dashboard and API are local-first (`127.0.0.1:3000` / `:4000`) with no hosted public URL. | `apps/dashboard/.env.example`, `docs/DEMO_RUNBOOK.md`, `gh repo view` (`homepageUrl: ""`). | Judges without local PostgreSQL inspect live Stellar Expert links, CI, and demo video instead of clicking a hosted app. | Keep disclosed honestly; ensure demo video showcases the live Next.js Dashboard clearly. | **No** |
| **P12-004** | **INFORMATIONAL** | Preserved Phase 9 security & cryptographic limitations (`postcss <= 8.5.22` build-time static CSS in `next@15.5.31`, `zod@3` mitigated by Fastify 256 KB body caps, Groth16 demonstration setup seed, no external third-party audit). | `docs/SECURITY_AND_TRUST_MODEL.md`, `v1.0.0-rc.2` release notes. | Demonstrates engineering honesty rather than overclaiming. | Maintain exact disclosure in hackathon portal text. | **No** |

**Summary:** `0` CRITICAL · `0` HIGH · `0` MEDIUM · `2` LOW · `2` INFORMATIONAL.
