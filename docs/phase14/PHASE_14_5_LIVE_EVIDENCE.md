# ORBIT TRUST — Phase 14.5 Live Evidence Reconciliation

## Verification Architecture
- Pure engine: `apps/dashboard/src/lib/chain-verifier.ts`
- API route: `apps/dashboard/src/app/api/verify-chain/route.ts` (15s cache, 3s `?force=1` cooldown, pinned `https://soroban-testnet.stellar.org` — rejects user-supplied RPC URLs)
- UI console: `apps/dashboard/src/components/interactive/LiveChainVerifier.tsx`
- Supported explicit states: `VERIFIED_LIVE`, `VERIFIED_CONTRACT_STATE`, `ARCHIVED_OUTSIDE_RPC_WINDOW`, `NOT_FOUND`, `FAILED`, `LOOKUP_ERROR`, `NETWORK_UNAVAILABLE`, `NETWORK_MISMATCH`, `UNVERIFIED`.

## Live Network & Contract State (Read-Only Probe)
- **Network:** Stellar Testnet (`Test SDF Network ; September 2015`, Protocol `30`)
- **Latest Ledger Checked:** `6,486,603` (retention window `6,365,644 – 6,486,603`)
- **Live Contract State (`VERIFIED_CONTRACT_STATE`):**
  - `AgentRegistry`: `9`
  - `TrustEscrow`: `11`
  - `ProofVerifier`: `6`

## Recent Verified Live Activity Discovered (`2026-12-28`, Inside Rolling RPC Window)
Total unique ORBIT TRUST transactions found in bounded `getEvents` scan from ledger `6484000`: **`34`**. Newest 6 independently verified via `getTransaction` (`VERIFIED_LIVE`):

| Operation | Contract | Ledger | UTC Timestamp | Transaction Hash |
| --- | --- | --- | --- | --- |
| Cryptographic Proof Verified | `ProofVerifier` | `6486188` | `2026-12-28T10:43:21Z` | `47b14080586b2e6a651dd28fb8be5bab67c9bc9c1af76e36b573609b4a092ea6` |
| Escrow Payment Released | `TrustEscrow` | `6486177` | `2026-12-28T10:42:26Z` | `886d3a407e4739b4235c73e5b64ac8230a505b30149d24b7a3d19cd221624503` |
| Delivery Approved | `TrustEscrow` | `6486176` | `2026-12-28T10:42:21Z` | `867b5fac99ce5740bbf25d02bb848a230ef032a74869d3e18663b786d8cc6ccd` |
| Evidence Submitted | `TrustEscrow` | `6486175` | `2026-12-28T10:42:16Z` | `a2ddb8d3c479a9fe2e8d6e8bee412a7bdfc031d459a8f35f6338f299ba7ae7bf` |
| Execution Started | `TrustEscrow` | `6486173` | `2026-12-28T10:42:06Z` | `de5bb23a1518d5546bda616dd5c0dd25894630eef09ab8e3ab0bde0560e28333` |
| Escrow Funded | `TrustEscrow` | `6486172` | `2026-12-28T10:42:01Z` | `b5784645558830f56049ec99e288cef2e1da459dff9198fd42e0a719aad52c25` |

## Preserved Historical Evidence (`2026-12-16`, `ARCHIVED_OUTSIDE_RPC_WINDOW`)
All 6 flagship milestones remain preserved with original hashes, historical ledgers (`6278648`–`6279977`), checked-in archive paths under `deployments/testnet/`, and Stellar Expert links. No historical ledger is presented as returned by a live RPC lookup.

## Optional Evidence Refresh Procedure
Because 34 genuine recent ORBIT TRUST transactions are already live and independently verified inside the current RPC window, **no new blockchain transaction was executed or required** in Phase 14.5. If future rolling expiration empties Section B, an owner-controlled Testnet wallet can execute `ProofVerifier.verify_ed25519` or `AgentRegistry.register_agent` through the live UI; it will appear automatically in Section B after confirmation.
