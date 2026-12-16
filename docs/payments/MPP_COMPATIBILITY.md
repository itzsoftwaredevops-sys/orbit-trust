# ORBIT TRUST — Machine Payments Protocol (MPP) Compatibility & Disclosure

## 1. Honest Interoperability Status

| Capability | Status | Details |
|---|---|---|
| `WWW-Authenticate: Payment ...` challenge formatting & parsing | **Implemented & Tested** | `MppProtocolAdapter.formatWwwAuthenticateChallenge` & `parseWwwAuthenticateChallenge` |
| `Authorization: Payment ...` credential validation | **Implemented & Tested** | Validates challenge expiry (`MPP_CHALLENGE_EXPIRED`), challenge ID binding (`MPP_CHALLENGE_MISMATCH`), method matching (`MPP_METHOD_MISMATCH`), and proof presence (`MPP_INVALID_CREDENTIAL_PROOF`) |
| `Payment-Receipt: ...` header mapping | **Declared** | Exposed via `GET /api/v1/mpp/capabilities` |
| `charge` intent | **Adapter-level supported** | Parsed and validated in `MppProtocolAdapter` |
| `session` / `subscription` intents | **Deferred** | Explicitly listed in `intentsDeferred` |
| Live Stellar MPP payment method & facilitator | **NOT YET SUPPORTED (`stellarMethodSupported: false`)** | No ratified Stellar MPP payment method specification or official Stellar MPP facilitator SDK is installed in this repository. All live Stellar Testnet HTTP payments execute over official **x402 V2 (`@x402/stellar@2.34.0`)**. |

## 2. Clean Extension Architecture

Both `OrbitStellarX402Facilitator` and `MppProtocolAdapter` implement the shared `PaymentProtocolAdapter` interface (`services/payment-gateway/src/types.ts`). When a ratified Stellar MPP payment method is published, it can be plugged into `MppProtocolAdapter` without altering the spending policy engine, replay guard, or PostgreSQL receipt schema (`payment_intents.protocol` already supports `'x402' | 'mpp'`).

## 3. Inspection Endpoint

`GET /api/v1/mpp/capabilities` returns the exact runtime capabilities object with `stellarMethodSupported: false` and `status: "ADAPTER_READY_AWAITING_STELLAR_METHOD_SPEC"`.
