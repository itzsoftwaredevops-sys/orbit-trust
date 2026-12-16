# ORBIT TRUST — Cryptographic Evidence & Signing Security (Phase 4)

Implemented in `@orbit-trust/crypto` (`packages/crypto/src/index.ts`) and exposed via `POST /api/v1/evidence/verify`.

## 1. Canonicalization & Commitment Rules
- All object keys are recursively sorted lexicographically (`canonicalizeJson`); non-finite numbers and `undefined` fields are rejected/omitted deterministically.
- The signable structure binds: `schemaVersion` (`1.0.0`), `agreementIdHex`, `taskId`, `providerAgentIdHex`, `keyVersion`, and `payload`.
- `canonicalPayloadHash = SHA-256(canonicalJson)`.
- `signatureHex = Ed25519.sign(providerSigningKey, Buffer.from(canonicalPayloadHash, 'hex'))`.

## 2. Trust Model & Key Binding
- **Never trust a payload-supplied public key:** `verifySignedEvidence` resolves `trustedPublicKey`, `expectedKeyCommitmentHex`, and `expectedKeyVersion` from the registered `AgentRegistry` state and verifies `SHA-256(rawPublicKey) === expectedKeyCommitmentHex`.
- **Replay & Tampering Prevention:** Any change to the payload (`PAYLOAD_HASH_TAMPERED`), signing key (`INVALID_ED25519_SIGNATURE`), agreement ID (`AGREEMENT_BINDING_MISMATCH`), task ID (`TASK_BINDING_MISMATCH`), or key version (`KEY_VERSION_MISMATCH`) fails verification deterministically.

## 3. Honest Cryptographic Boundary
- An Ed25519 signature proves **attribution to the registered key** and **post-signing byte integrity**.
- It does **not** prove external factual accuracy of dataset claims, and it is **not** ML-DSA or ZK (both are deferred to Phase 5).
