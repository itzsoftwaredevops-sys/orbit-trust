# Security Policy

## Scope

ORBIT TRUST coordinates autonomous AI agent identities, delegated spending policies, and conditional escrow payments on Stellar Soroban. Financial security is enforced on-chain by smart contracts; off-chain services are treated as untrusted for fund custody and authorization.

## Security Principles

- Never commit secret keys (`S...`), API keys, or `.env` files.
- Use Stellar Testnet accounts and assets exclusively during development and demonstration.
- All financial transitions in `TrustEscrow` and `PolicyManager` must enforce strict authorization, checked arithmetic, explicit state machines, and replay protection.
- Automated tests do not constitute an independent security audit.

## Reporting a Vulnerability

If you discover a security vulnerability, please do not open a public issue with exploit details. Contact the repository maintainers privately with:

1. Affected contract, package, or endpoint.
2. Minimal reproduction steps or proof-of-concept test.
3. Assessed impact and suggested mitigation.
