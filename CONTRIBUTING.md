# Contributing to ORBIT TRUST

Thank you for your interest in contributing to ORBIT TRUST.

## Development Workflow

1. Fork or branch from `main`.
2. Keep changes focused, minimal, and aligned with the current development phase.
3. Follow conventional commits:
   - `feat(contracts): ...`
   - `feat(policy): ...`
   - `feat(escrow): ...`
   - `feat(agents): ...`
   - `feat(crypto): ...`
   - `feat(payments): ...`
   - `feat(ui): ...`
   - `test(security): ...`
   - `docs: ...`
   - `chore: ...`

## Verification Before Opening a PR

Run all relevant checks locally:

```bash
npm run typecheck
npm run build
npm test
npm run lint:contracts
npm run fmt:contracts
```

Never commit `.env`, private keys, or fabricated test/deployment evidence.
