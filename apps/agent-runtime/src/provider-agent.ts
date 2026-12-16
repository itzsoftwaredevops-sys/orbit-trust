import {
  createSignedEvidence,
  type SignedEvidenceEnvelope,
  type StructuredResearchDataset,
} from '@orbit-trust/crypto';
import type { EvidenceStore } from '@orbit-trust/evidence-service';
import type { AgentCapability, AgentIdentityRecord, ServiceProposal } from './types.js';

export class DataAgent {
  public readonly identity: AgentIdentityRecord;
  public readonly capability: AgentCapability;
  private readonly signingSecretKey: string;
  private readonly evidenceStore: EvidenceStore;

  constructor(params: {
    identity: AgentIdentityRecord;
    assetContractId: string;
    signingSecretKey: string;
    evidenceStore: EvidenceStore;
    priceStroops?: string;
  }) {
    this.identity = params.identity;
    this.signingSecretKey = params.signingSecretKey;
    this.evidenceStore = params.evidenceStore;
    this.capability = {
      capabilityId: 'structured-research-package-v1',
      name: 'Structured Research Data Package',
      description:
        'Deterministic synthetic research dataset generation with canonical SHA-256 commitment and Ed25519 attestation.',
      priceStroops: params.priceStroops ?? '10000000', // 1 XLM
      assetContractId: params.assetContractId,
      deterministic: true,
      schemaVersion: '1.0.0',
    };
  }

  public getCapabilities(): AgentCapability[] {
    return [this.capability];
  }

  /**
   * Independently validates buyer proposal terms before accepting.
   */
  public validateProposal(proposal: ServiceProposal): { accepted: boolean; reason?: string } {
    if (proposal.capabilityId !== this.capability.capabilityId) {
      return { accepted: false, reason: 'UNKNOWN_CAPABILITY' };
    }
    if (proposal.assetContractId !== this.capability.assetContractId) {
      return { accepted: false, reason: 'UNSUPPORTED_ASSET' };
    }
    if (proposal.priceStroops !== BigInt(this.capability.priceStroops)) {
      return { accepted: false, reason: 'PRICE_MISMATCH' };
    }
    if (proposal.deadlineSec <= Math.floor(Date.now() / 1000) + 30) {
      return { accepted: false, reason: 'DEADLINE_TOO_SHORT' };
    }
    return { accepted: true };
  }

  /**
   * Deterministic demonstration task: produces identical structured output
   * for identical inputs without paid LLM dependencies.
   */
  public executeDeterministicTask(
    proposal: ServiceProposal,
    executedAtIso: string
  ): StructuredResearchDataset {
    return {
      taskId: proposal.taskId,
      agreementIdHex: proposal.agreementIdHex.toLowerCase(),
      topic: proposal.topic,
      dataSourceType: 'SYNTHETIC_TEST_DATA',
      disclaimer:
        'Deterministic synthetic benchmark dataset generated locally by DataAgent for ORBIT TRUST Phase 4 verification.',
      providerAgentIdHex: this.identity.agentIdHex.toLowerCase(),
      executedAt: executedAtIso,
      records: [
        {
          recordId: `${proposal.taskId}-001`,
          category: 'protocol_benchmark',
          metric: 'soroban_ledger_close_target_sec',
          value: '5.0',
          sourceLabel: 'synthetic-stellar-p30-fixture',
        },
        {
          recordId: `${proposal.taskId}-002`,
          category: 'escrow_safety',
          metric: 'cei_double_settlement_guard',
          value: 'ENFORCED_ON_CHAIN',
          sourceLabel: 'synthetic-orbit-escrow-fixture',
        },
        {
          recordId: `${proposal.taskId}-003`,
          category: 'policy_governance',
          metric: 'cumulative_quota_enforcement',
          value: 'POLICY_MANAGER_SOROBAN',
          sourceLabel: 'synthetic-orbit-policy-fixture',
        },
      ],
    };
  }

  public async executeAndSignEvidence(
    proposal: ServiceProposal,
    executedAtIso = new Date().toISOString()
  ): Promise<{ envelope: SignedEvidenceEnvelope; storageUri: string }> {
    const dataset = this.executeDeterministicTask(proposal, executedAtIso);
    const envelope = createSignedEvidence(
      {
        agreementIdHex: proposal.agreementIdHex,
        taskId: proposal.taskId,
        providerAgentIdHex: this.identity.agentIdHex,
        keyVersion: this.identity.keyVersion,
        payload: dataset,
      },
      this.signingSecretKey
    );
    const stored = await this.evidenceStore.put(envelope);
    return { envelope, storageUri: stored.storageUri };
  }
}
