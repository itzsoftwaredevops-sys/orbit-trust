export const PROTOCOL_NAME = 'ORBIT TRUST';
export const PROTOCOL_VERSION = '0.1.0';

export const STELLAR_TESTNET = {
  network: 'testnet',
  passphrase: 'Test SDF Network ; September 2015',
  rpcUrl: 'https://soroban-testnet.stellar.org',
  horizonUrl: 'https://horizon-testnet.stellar.org',
  friendbotUrl: 'https://friendbot.stellar.org',
  explorerBaseUrl: 'https://stellar.expert/explorer/testnet',
} as const;

export enum AgentStatus {
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  REVOKED = 'REVOKED',
}

export enum EscrowState {
  CREATED = 'CREATED',
  FUNDED = 'FUNDED',
  IN_PROGRESS = 'IN_PROGRESS',
  EVIDENCE_SUBMITTED = 'EVIDENCE_SUBMITTED',
  APPROVED = 'APPROVED',
  SETTLED = 'SETTLED',
  DISPUTED = 'DISPUTED',
  REFUNDED = 'REFUNDED',
  CANCELLED = 'CANCELLED',
}

export interface ContractAddresses {
  agentRegistry: string;
  policyManager: string;
  trustEscrow: string;
  proofVerifier: string;
  reputationRegistry: string;
}

export * from './reputation.js';
