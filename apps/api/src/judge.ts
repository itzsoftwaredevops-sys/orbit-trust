// Registered before all plugins and routes. A GET may itself initiate a payment.
const publicPaths = new Set([
  '/health', '/ready', '/api/v1/health', '/api/v1/network', '/api/v1/contracts',
  '/api/v1/indexer/status', '/api/v1/agents', '/api/v1/agreements',
  '/api/v1/transactions', '/api/v1/events', '/api/v1/payments/receipts',
  '/api/v1/mpp/capabilities', '/api/v1/payments/demo-evidence',
  '/api/v1/agent-runtime/demo-evidence',
  '/api/v1/crypto/capabilities', '/api/v1/crypto/proof-verifier/evidence',
  '/api/v1/reputation/analytics', '/api/v1/reputation/leaderboard',
  '/api/v1/reputation/score-methodology', '/api/v1/reputation/demo-evidence',
]);
const policies = /^\/api\/v1\/agents\/[a-fA-F0-9]{8}-(?:[a-fA-F0-9]{4}-){3}[a-fA-F0-9]{12}\/policies$/;

// Exact public column projections matching scripts/judge/data.mjs so judge mode
// never exposes unrestricted SELECT * columns even against the full dev database.
export const JUDGE_PUBLIC_COLUMNS = {
  agents: 'id, agent_id_hex, owner_public_key, status, chain_status, created_at',
  agreements: 'id, agreement_id_hex, state, payment_amount, buyer_owner, provider_owner, created_at',
  policies: 'id, agent_id, policy_id_hex, status, max_per_tx, max_cumulative, allowed_asset, expires_at, created_at',
  transactions: 'id, method, status, contract_id, created_at',
  contract_events: 'id, contract_name, event_type, ledger_sequence, tx_hash, indexed_at',
  payment_receipts: 'receipt_id, protocol, protocol_version, amount, ledger_sequence, settlement_status, transaction_hash, confirmed_at',
} as const;

export function allowJudgeRead(method: string, url: string): boolean {
  const path = url.split('?', 1)[0];
  if (method !== 'GET' && method !== 'HEAD') return false;
  return publicPaths.has(path) || policies.test(path);
}

export function sanitizePhase4EvidenceForJudge(raw: Record<string, unknown>): Record<string, unknown> {
  const pickAgent = (val: unknown) => {
    const a = (val ?? {}) as Record<string, unknown>;
    return {
      name: a.name ?? null,
      role: a.role ?? null,
      agentIdHex: a.agentIdHex ?? null,
      ownerPublicKey: a.ownerPublicKey ?? null,
      keyVersion: a.keyVersion ?? null,
      registrationTxHash: a.registrationTxHash ?? null,
      registrationLedger: a.registrationLedger ?? null,
    };
  };
  const ev = (raw.evidence ?? {}) as Record<string, unknown>;
  const steps = Array.isArray(raw.steps)
    ? raw.steps.map((item) => {
        const s = (item ?? {}) as Record<string, unknown>;
        return {
          step: s.step ?? null,
          stage: s.stage ?? null,
          actor: s.actor ?? null,
          enforcementLayer: s.enforcementLayer ?? null,
          status: s.status ?? null,
          txHash: s.txHash ?? null,
          ledger: s.ledger ?? null,
          explorerUrl: s.explorerUrl ?? null,
          timestamp: s.timestamp ?? null,
        };
      })
    : [];
  return {
    executedAt: raw.executedAt ?? null,
    network: raw.network ?? null,
    contracts: raw.contracts ?? null,
    buyer: pickAgent(raw.buyer),
    provider: pickAgent(raw.provider),
    capability: raw.capability ?? null,
    policy: raw.policy ?? null,
    agreement: raw.agreement ?? null,
    evidence: {
      commitmentHash: ev.commitmentHash ?? null,
      algorithm: ev.algorithm ?? null,
      keyVersion: ev.keyVersion ?? null,
      verification: ev.verification ?? null,
    },
    steps,
  };
}
