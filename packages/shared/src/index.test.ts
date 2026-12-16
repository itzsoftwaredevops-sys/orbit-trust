import assert from 'node:assert/strict';
import test from 'node:test';
import { AgentStatus, EscrowState, PROTOCOL_NAME, STELLAR_TESTNET } from './index.js';

test('shared protocol constants and enums are defined', () => {
  assert.equal(PROTOCOL_NAME, 'ORBIT TRUST');
  assert.equal(STELLAR_TESTNET.passphrase, 'Test SDF Network ; September 2015');
  assert.equal(AgentStatus.ACTIVE, 'ACTIVE');
  assert.equal(EscrowState.SETTLED, 'SETTLED');
});
