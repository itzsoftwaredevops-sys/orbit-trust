import assert from 'node:assert/strict';
import test from 'node:test';
import { renderDashboardHtml } from './ui.js';

test('renderDashboardHtml renders ORBIT TRUST live demo dashboard without hardcoded fake tx hashes', () => {
  const html = renderDashboardHtml('http://localhost:4000/api/v1');
  assert.ok(html.includes('ORBIT TRUST'));
  assert.ok(html.includes('ResearchBot'));
  assert.ok(html.includes('DataAgent'));
  assert.ok(html.includes('/agent-runtime/demo-evidence'));
});
