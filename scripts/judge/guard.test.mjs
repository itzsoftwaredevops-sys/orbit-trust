import test from 'node:test';
import assert from 'node:assert/strict';
import { allowJudgeRead as allow } from '../../apps/api/src/judge.ts';

test('dashboard queries and readiness', () => {
  for (const path of ['/ready', '/health', '/api/v1/health', ...[
    'network','contracts','indexer/status','agents?limit=50','agreements','transactions',
    'events?limit=40','payments/receipts','payments/demo-evidence','mpp/capabilities',
    'crypto/capabilities','crypto/proof-verifier/evidence','reputation/analytics',
    'reputation/leaderboard?minRecords=1&limit=25','reputation/score-methodology',
    'reputation/demo-evidence','agents/4dccf851-f8f5-4acf-a8be-c326d78d5bc4/policies'
  ].map(x => '/api/v1/' + x)]) assert.equal(allow('GET', path), true, path);
  assert.equal(allow('HEAD', '/ready'), true);
});
test('writes stay closed even on readable paths', () => {
  for (const method of ['POST','PATCH','PUT','DELETE','OPTIONS'])
    assert.equal(allow(method, '/api/v1/agents'), false);
});
test('other paths are private, including GET payment challenges', () => {
  for (const path of ['/docs','/api/v1/auth/me','/api/v1/auth/register',
    '/api/v1/paid/research-package/topic','/api/v1/payments/intents',
    '/api/v1/agents/bad/policies','/api/v1/agents/../auth/me','/api/v1/new-route'])
    assert.equal(allow('GET', path), false, path);
});
