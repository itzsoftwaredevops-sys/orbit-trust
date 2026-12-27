// Registered before all plugins and routes. A GET may itself initiate a payment.
const publicPaths = new Set([
  '/health', '/ready', '/api/v1/health', '/api/v1/network', '/api/v1/contracts',
  '/api/v1/indexer/status', '/api/v1/agents', '/api/v1/agreements',
  '/api/v1/transactions', '/api/v1/events', '/api/v1/payments/receipts',
  '/api/v1/mpp/capabilities', '/api/v1/payments/demo-evidence',
  '/api/v1/crypto/capabilities', '/api/v1/crypto/proof-verifier/evidence',
  '/api/v1/reputation/analytics', '/api/v1/reputation/leaderboard',
  '/api/v1/reputation/score-methodology', '/api/v1/reputation/demo-evidence',
]);
const policies = /^\/api\/v1\/agents\/[a-fA-F0-9]{8}-(?:[a-fA-F0-9]{4}-){3}[a-fA-F0-9]{12}\/policies$/;

export function allowJudgeRead(method: string, url: string): boolean {
  const path = url.split('?', 1)[0];
  if (method !== 'GET' && method !== 'HEAD') return false;
  return publicPaths.has(path) || policies.test(path);
}
