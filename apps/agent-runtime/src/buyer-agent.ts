import {
  verifySignedEvidence,
  type EvidenceVerificationResult,
  type SignedEvidenceEnvelope,
} from '@orbit-trust/crypto';
import {
  evaluateSpendingPolicy,
  type PolicyEvaluationResult,
  type SpendingPolicySnapshot,
} from '@orbit-trust/policy-engine';
import type { AgentIdentityRecord, ServiceProposal } from './types.js';

export class ResearchBot {
  public readonly identity: AgentIdentityRecord;

  constructor(identity: AgentIdentityRecord) {
    this.identity = identity;
  }

  public evaluateQuote(
    policy: SpendingPolicySnapshot,
    proposal: ServiceProposal,
    providerOwnerPublicKey: string
  ): PolicyEvaluationResult {
    return evaluateSpendingPolicy(policy, {
      asset: proposal.assetContractId,
      counterparty: providerOwnerPublicKey,
      amount: proposal.priceStroops,
    });
  }

  /**
   * Independently verifies provider evidence against the trusted registered
   * provider identity and key commitment (never trusting payload-supplied keys).
   */
  public verifyProviderEvidence(
    envelope: SignedEvidenceEnvelope,
    proposal: ServiceProposal,
    trustedProvider: AgentIdentityRecord
  ): EvidenceVerificationResult {
    return verifySignedEvidence(envelope, {
      agreementIdHex: proposal.agreementIdHex,
      taskId: proposal.taskId,
      providerAgentIdHex: trustedProvider.agentIdHex,
      trustedPublicKey: trustedProvider.ownerPublicKey,
      expectedKeyCommitmentHex: trustedProvider.keyCommitmentHex,
      expectedKeyVersion: trustedProvider.keyVersion,
    });
  }
}
