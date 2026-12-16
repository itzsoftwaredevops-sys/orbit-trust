import assert from 'node:assert/strict';
import test from 'node:test';
import { Keypair } from '@orbit-trust/stellar-client';
import {
  canonicalizeJson,
  computeKeyCommitment,
  createSignedEvidence,
  verifySignedEvidence,
  type StructuredResearchDataset,
} from './index.js';

function makeDataset(agreementIdHex: string, taskId: string, providerAgentIdHex: string): StructuredResearchDataset {
  return {
    taskId,
    agreementIdHex,
    topic: 'Stellar Protocol 30 Agentic Settlement Metrics',
    dataSourceType: 'SYNTHETIC_TEST_DATA',
    disclaimer: 'Deterministic synthetic test dataset for ORBIT TRUST Phase 4 verification.',
    providerAgentIdHex,
    executedAt: '2026-12-16T10:00:00.000Z',
    records: [
      {
        recordId: 'rec-001',
        category: 'settlement',
        metric: 'finality_seconds',
        value: '5.0',
        sourceLabel: 'synthetic-benchmark-v1',
      },
    ],
  };
}

test('canonicalizeJson is deterministic regardless of key insertion order', () => {
  const a = canonicalizeJson({ b: 2, a: 1, nested: { z: true, y: 'ok' } });
  const b = canonicalizeJson({ nested: { y: 'ok', z: true }, a: 1, b: 2 });
  assert.equal(a, b);
});

test('createSignedEvidence and verifySignedEvidence enforce Ed25519 integrity and bindings', () => {
  const providerKp = Keypair.random();
  const attackerKp = Keypair.random();
  const agreementIdHex = 'aa'.repeat(32);
  const providerAgentIdHex = 'bb'.repeat(32);
  const taskId = 'task-research-001';
  const expectedKeyCommitmentHex = computeKeyCommitment(providerKp.publicKey());

  const payload = makeDataset(agreementIdHex, taskId, providerAgentIdHex);
  const envelope = createSignedEvidence(
    { agreementIdHex, taskId, providerAgentIdHex, keyVersion: 1, payload },
    providerKp.secret()
  );

  // 1. Valid evidence passes
  const ok = verifySignedEvidence(envelope, {
    agreementIdHex,
    taskId,
    providerAgentIdHex,
    trustedPublicKey: providerKp.publicKey(),
    expectedKeyCommitmentHex,
    expectedKeyVersion: 1,
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.reasons.length, 0);

  // 2. Tampered payload fails
  const tampered = structuredClone(envelope);
  tampered.payload.records[0].value = '999.9';
  const tamperedRes = verifySignedEvidence(tampered, {
    agreementIdHex,
    taskId,
    providerAgentIdHex,
    trustedPublicKey: providerKp.publicKey(),
    expectedKeyCommitmentHex,
    expectedKeyVersion: 1,
  });
  assert.equal(tamperedRes.valid, false);
  assert.ok(tamperedRes.reasons.includes('PAYLOAD_HASH_TAMPERED'));

  // 3. Evidence signed by unrelated key fails
  const forged = createSignedEvidence(
    { agreementIdHex, taskId, providerAgentIdHex, keyVersion: 1, payload },
    attackerKp.secret()
  );
  const forgedRes = verifySignedEvidence(forged, {
    agreementIdHex,
    taskId,
    providerAgentIdHex,
    trustedPublicKey: providerKp.publicKey(),
    expectedKeyCommitmentHex,
    expectedKeyVersion: 1,
  });
  assert.equal(forgedRes.valid, false);
  assert.ok(forgedRes.reasons.includes('INVALID_ED25519_SIGNATURE'));

  // 4. Cross-agreement replay fails
  const replayAgreementRes = verifySignedEvidence(envelope, {
    agreementIdHex: 'cc'.repeat(32),
    taskId,
    providerAgentIdHex,
    trustedPublicKey: providerKp.publicKey(),
    expectedKeyCommitmentHex,
    expectedKeyVersion: 1,
  });
  assert.equal(replayAgreementRes.valid, false);
  assert.ok(replayAgreementRes.reasons.includes('AGREEMENT_BINDING_MISMATCH'));

  // 5. Cross-task replay fails
  const replayTaskRes = verifySignedEvidence(envelope, {
    agreementIdHex,
    taskId: 'task-research-999',
    providerAgentIdHex,
    trustedPublicKey: providerKp.publicKey(),
    expectedKeyCommitmentHex,
    expectedKeyVersion: 1,
  });
  assert.equal(replayTaskRes.valid, false);
  assert.ok(replayTaskRes.reasons.includes('TASK_BINDING_MISMATCH'));
});
