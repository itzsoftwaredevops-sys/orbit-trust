import type { ReputationScoreResult } from '@orbit-trust/shared';

export type StellarNetworkId = 'stellar:testnet';

export interface PaginationParams {
  limit?: number;
  offset?: number;
}

export interface AuthSessionResponse {
  user: {
    id: string;
    email: string;
    displayName: string;
    role: string;
  };
  accessToken: string;
}

export interface RegisterAgentInput {
  agentIdHex: string;
  ownerPublicKey: string;
  keyCommitmentHex: string;
  metadataUri: string;
  metadataHashHex: string;
}

export interface CreatePolicyInput {
  policyIdHex: string;
  allowedAsset: string;
  maxPerTx: string;
  maxCumulative: string;
  allowedCounterparties?: string[];
  validFrom: string;
  expiresAt: string;
}

export interface EvaluatePolicyInput {
  asset: string;
  counterparty: string;
  amount: string;
}

export interface PolicyEvaluationResponse {
  allowed: boolean;
  reasons: string[];
  authoritativeNote: string;
}

export interface CreateAgreementInput {
  agreementIdHex: string;
  buyerAgentHex: string;
  providerAgentHex: string;
  buyerOwner: string;
  providerOwner: string;
  arbitrator: string;
  paymentAsset: string;
  paymentAmount: string;
  taskDescriptionHash: string;
  acceptanceCriteriaHash: string;
  deadline: string;
}

export interface NetworkInfo {
  network: 'testnet';
  rpcUrl: string;
  status: string;
  latestLedger: number;
  protocolVersion: number;
  passphrase: string;
  nativeXlmSacContractId: string;
}

export interface ContractsInfo {
  network: 'testnet';
  contracts: {
    agentRegistry: string;
    policyManager: string;
    trustEscrow: string;
    proofVerifier: string;
    reputationRegistry: string;
  };
  deferred: Record<string, string>;
}

export interface AgentReputationProfile {
  agentIdHex: string;
  contractId: string;
  score: ReputationScoreResult;
}

export interface ReputationRecordVerification {
  recordIdHex: string;
  agentIdHex: string;
  txHash: string;
  rpcStatus: string;
  ledger?: number;
  explorerUrl?: string;
  verifiedOnChain: boolean;
}
