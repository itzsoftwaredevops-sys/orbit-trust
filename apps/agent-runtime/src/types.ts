import type { EvidenceVerificationResult, SignedEvidenceEnvelope } from '@orbit-trust/crypto';

export type EnforcementLayer =
  | 'AGENT_RUNTIME'
  | 'API'
  | 'CRYPTO_VERIFIER'
  | 'SOROBAN_CONTRACT';

export interface AgentCapability {
  capabilityId: string;
  name: string;
  description: string;
  priceStroops: string;
  assetContractId: string;
  deterministic: true;
  schemaVersion: '1.0.0';
}

export interface AgentIdentityRecord {
  name: 'ResearchBot' | 'DataAgent';
  role: 'BUYER' | 'PROVIDER';
  agentIdHex: string;
  ownerPublicKey: string;
  keyCommitmentHex: string;
  keyVersion: number;
  metadataUri: string;
  registrationTxHash?: string;
  registrationLedger?: number;
}

export interface ServiceProposal {
  taskId: string;
  agreementIdHex: string;
  topic: string;
  capabilityId: string;
  priceStroops: bigint;
  assetContractId: string;
  deadlineSec: number;
}

export interface WorkflowTraceStep {
  step: string;
  stage: string;
  actor: 'ResearchBot' | 'DataAgent' | 'ORBIT_TRUST' | 'SOROBAN_TESTNET';
  enforcementLayer: EnforcementLayer;
  correlationId: string;
  timestamp: string;
  status: 'OK' | 'REJECTED';
  txHash?: string;
  ledger?: number;
  explorerUrl?: string;
  details?: Record<string, unknown>;
}

export interface AutonomousWorkflowResult {
  correlationId: string;
  executedAt: string;
  network: 'testnet';
  contracts: {
    agentRegistry: string;
    policyManager: string;
    trustEscrow: string;
    xlmSac: string;
  };
  buyer: AgentIdentityRecord;
  provider: AgentIdentityRecord;
  capability: AgentCapability;
  policy: {
    policyIdHex: string;
    maxPerTxStroops: string;
    maxCumulativeStroops: string;
    createTxHash: string;
    authorizeSpendTxHash: string;
    recordSpendTxHash: string;
  };
  agreement: {
    agreementIdHex: string;
    taskId: string;
    amountStroops: string;
    createTxHash: string;
    fundTxHash: string;
    startTxHash: string;
    submitEvidenceTxHash: string;
    approveTxHash: string;
    releaseTxHash: string;
    settlementLedger: number;
    settlementExplorerUrl: string;
    finalOnChainReleasedAmount: string;
  };
  evidence: {
    storageUri: string;
    commitmentHash: string;
    algorithm: 'Ed25519';
    keyVersion: number;
    envelope: SignedEvidenceEnvelope;
    verification: EvidenceVerificationResult;
  };
  steps: WorkflowTraceStep[];
}
