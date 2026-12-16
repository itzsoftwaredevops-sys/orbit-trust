import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { computeKeyCommitment } from '@orbit-trust/crypto';
import { LocalEvidenceStore } from '@orbit-trust/evidence-service';
import { Keypair } from '@orbit-trust/stellar-client';
import { ResearchBot } from './buyer-agent.js';
import { DataAgent } from './provider-agent.js';
import type { AgentIdentityRecord, ServiceProposal } from './types.js';

test('DataAgent produces deterministic evidence and ResearchBot verifies or rejects adversarial tampering', async () => {
  const buyerKp = Keypair.random();
  const providerKp = Keypair.random();
  const xlmSac = 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC';
  const store = new LocalEvidenceStore(join(tmpdir(), `orbit-evidence-${Date.now()}`));

  const buyerIdentity: AgentIdentityRecord = {
    name: 'ResearchBot',
    role: 'BUYER',
    agentIdHex: '11'.repeat(32),
    ownerPublicKey: buyerKp.publicKey(),
    keyCommitmentHex: computeKeyCommitment(buyerKp.publicKey()),
    keyVersion: 1,
    metadataUri: 'https://orbit-trust.io/agents/research-bot.json',
  };
  const providerIdentity: AgentIdentityRecord = {
    name: 'DataAgent',
    role: 'PROVIDER',
    agentIdHex: '22'.repeat(32),
    ownerPublicKey: providerKp.publicKey(),
    keyCommitmentHex: computeKeyCommitment(providerKp.publicKey()),
    keyVersion: 1,
    metadataUri: 'https://orbit-trust.io/agents/data-agent.json',
  };

  const researchBot = new ResearchBot(buyerIdentity);
  const dataAgent = new DataAgent({
    identity: providerIdentity,
    assetContractId: xlmSac,
    signingSecretKey: providerKp.secret(),
    evidenceStore: store,
  });

  const proposal: ServiceProposal = {
    taskId: 'task-det-001',
    agreementIdHex: '33'.repeat(32),
    topic: 'Deterministic Benchmark',
    capabilityId: 'structured-research-package-v1',
    priceStroops: 10_000_000n,
    assetContractId: xlmSac,
    deadlineSec: Math.floor(Date.now() / 1000) + 3600,
  };

  assert.equal(dataAgent.validateProposal(proposal).accepted, true);

  // Repeatability check: identical inputs -> identical canonical hash
  const fixedTs = '2026-12-16T11:00:00.000Z';
  const run1 = await dataAgent.executeAndSignEvidence(proposal, fixedTs);
  const run2 = await dataAgent.executeAndSignEvidence(proposal, fixedTs);
  assert.equal(run1.envelope.canonicalPayloadHash, run2.envelope.canonicalPayloadHash);

  // ResearchBot independently verifies stored evidence
  const verification = researchBot.verifyProviderEvidence(run1.envelope, proposal, providerIdentity);
  assert.equal(verification.valid, true);

  // Adversarial: tampered payload rejected
  const tampered = structuredClone(run1.envelope);
  tampered.payload.topic = 'Tampered Topic';
  const bad = researchBot.verifyProviderEvidence(tampered, proposal, providerIdentity);
  assert.equal(bad.valid, false);
});
