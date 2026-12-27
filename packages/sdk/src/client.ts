import {
  OrbitHttpClient,
  type OrbitHttpClientConfig,
} from '@orbit-trust/api-client';
import type { ReputationScoreResult } from '@orbit-trust/shared';
import type {
  AgentReputationProfile,
  AuthSessionResponse,
  ContractsInfo,
  CreateAgreementInput,
  CreatePolicyInput,
  EvaluatePolicyInput,
  NetworkInfo,
  PaginationParams,
  PolicyEvaluationResponse,
  RegisterAgentInput,
  ReputationRecordVerification,
} from './types.js';

export type OrbitTrustConfig = OrbitHttpClientConfig;

/**
 * Browser- and Node-compatible TypeScript SDK for ORBIT TRUST.
 *
 * Security boundary:
 * - Never holds private keys or bypasses Soroban on-chain authorization.
 * - Never retries financial mutations automatically; timeouts surface SettlementUnknownError.
 */
export class OrbitTrust {
  public readonly http: OrbitHttpClient;

  public readonly auth: {
    register: (input: { email: string; displayName: string; password: string }) => Promise<AuthSessionResponse>;
    login: (input: { email: string; password: string }) => Promise<AuthSessionResponse>;
    logout: () => Promise<{ loggedOut: boolean }>;
    me: () => Promise<AuthSessionResponse['user']>;
    setAccessToken: (token: string | undefined) => void;
  };

  public readonly agents: {
    register: (input: RegisterAgentInput, idempotencyKey?: string) => Promise<Record<string, unknown>>;
    list: (params?: PaginationParams & { status?: 'ACTIVE' | 'SUSPENDED' | 'REVOKED' }) => Promise<Record<string, unknown>[]>;
    get: (agentUuid: string) => Promise<Record<string, unknown>>;
    update: (agentUuid: string, input: { metadataUri: string; metadataHashHex: string }) => Promise<Record<string, unknown>>;
    getHistory: (agentUuid: string) => Promise<Record<string, unknown>>;
    getTransactions: (agentUuid: string) => Promise<Record<string, unknown>[]>;
  };

  public readonly policies: {
    create: (agentUuid: string, input: CreatePolicyInput) => Promise<Record<string, unknown>>;
    listForAgent: (agentUuid: string) => Promise<Record<string, unknown>[]>;
    get: (policyUuid: string) => Promise<Record<string, unknown>>;
    update: (policyUuid: string, input: { maxPerTx: string; maxCumulative: string; expiresAt: string }) => Promise<Record<string, unknown>>;
    revoke: (policyUuid: string) => Promise<Record<string, unknown>>;
    evaluate: (policyUuid: string, input: EvaluatePolicyInput) => Promise<PolicyEvaluationResponse>;
  };

  public readonly agreements: {
    create: (input: CreateAgreementInput, idempotencyKey?: string) => Promise<Record<string, unknown>>;
    list: (params?: PaginationParams & { state?: string }) => Promise<Record<string, unknown>[]>;
    get: (agreementUuid: string) => Promise<Record<string, unknown>>;
    fund: (agreementUuid: string) => Promise<Record<string, unknown>>;
    start: (agreementUuid: string) => Promise<Record<string, unknown>>;
    submitEvidence: (agreementUuid: string) => Promise<Record<string, unknown>>;
    approve: (agreementUuid: string) => Promise<Record<string, unknown>>;
    dispute: (agreementUuid: string) => Promise<Record<string, unknown>>;
    resolve: (agreementUuid: string) => Promise<Record<string, unknown>>;
  };

  public readonly escrows: {
    get: (escrowOrAgreementUuid: string) => Promise<Record<string, unknown>>;
    getHistory: (escrowOrAgreementUuid: string) => Promise<Record<string, unknown>>;
  };

  public readonly payments: {
    getProtocols: () => Promise<Record<string, unknown>>;
    getX402Supported: () => Promise<Record<string, unknown>>;
    getMppCapabilities: () => Promise<Record<string, unknown>>;
    listIntents: (params?: PaginationParams) => Promise<Record<string, unknown>[]>;
    getDemoEvidence: () => Promise<Record<string, unknown> | null>;
  };

  public readonly agentRuntime: {
    getDemoEvidence: () => Promise<Record<string, unknown> | null>;
  };

  public readonly receipts: {
    list: (params?: PaginationParams) => Promise<Record<string, unknown>[]>;
    get: (receiptId: string) => Promise<Record<string, unknown>>;
  };

  public readonly proofs: {
    getCapabilities: () => Promise<Record<string, unknown>>;
    getProofVerifierEvidence: () => Promise<Record<string, unknown> | null>;
    verifySignedEvidence: (input: {
      envelope: Record<string, unknown>;
      expected: {
        agreementIdHex: string;
        taskId: string;
        providerAgentIdHex: string;
        trustedPublicKey: string;
        expectedKeyCommitmentHex: string;
        expectedKeyVersion: number;
      };
    }) => Promise<Record<string, unknown>>;
  };

  public readonly reputation: {
    getAgent: (agentIdHex: string) => Promise<AgentReputationProfile>;
    getScore: (agentIdHex: string) => Promise<ReputationScoreResult>;
    getRecords: (agentIdHex: string, params?: PaginationParams) => Promise<Record<string, unknown>[]>;
    getHistory: (agentIdHex: string, params?: PaginationParams) => Promise<Record<string, unknown>>;
    getRecord: (recordIdHex: string) => Promise<Record<string, unknown>>;
    verifyRecord: (recordIdHex: string) => Promise<ReputationRecordVerification>;
    getLeaderboard: (params?: PaginationParams & { minRecords?: number }) => Promise<ReputationScoreResult[]>;
    getIssuers: () => Promise<Record<string, unknown>[]>;
    getMethodology: () => Promise<Record<string, unknown>>;
    getAnalytics: () => Promise<Record<string, unknown>>;
    getHealth: () => Promise<Record<string, unknown>>;
    getDemoEvidence: () => Promise<Record<string, unknown> | null>;
  };

  public readonly transactions: {
    list: (params?: PaginationParams) => Promise<Record<string, unknown>[]>;
    get: (txHash: string) => Promise<Record<string, unknown>>;
    getEvents: (params?: PaginationParams & { contractName?: string; eventType?: string }) => Promise<Record<string, unknown>[]>;
    getEvent: (eventUuid: string) => Promise<Record<string, unknown>>;
  };

  public readonly network: {
    getInfo: () => Promise<NetworkInfo>;
    getContracts: () => Promise<ContractsInfo>;
    getIndexerStatus: () => Promise<Record<string, unknown>>;
    getIndexerCursor: () => Promise<Record<string, unknown>[]>;
  };

  public readonly health: {
    check: () => Promise<Record<string, unknown>>;
    ready: () => Promise<Record<string, unknown>>;
  };

  constructor(config: OrbitTrustConfig) {
    this.http = new OrbitHttpClient(config);

    this.auth = {
      register: async (input) => {
        const res = await this.http.request<AuthSessionResponse>('/auth/register', {
          method: 'POST',
          body: input,
        });
        this.http.setAccessToken(res.data.accessToken);
        return res.data;
      },
      login: async (input) => {
        const res = await this.http.request<AuthSessionResponse>('/auth/login', {
          method: 'POST',
          body: input,
        });
        this.http.setAccessToken(res.data.accessToken);
        return res.data;
      },
      logout: async () => {
        const res = await this.http.request<{ loggedOut: boolean }>('/auth/logout', { method: 'POST' });
        this.http.setAccessToken(undefined);
        return res.data;
      },
      me: async () => (await this.http.request<AuthSessionResponse['user']>('/auth/me')).data,
      setAccessToken: (token) => this.http.setAccessToken(token),
    };

    this.agents = {
      register: async (input, idempotencyKey) =>
        (
          await this.http.request<Record<string, unknown>>('/agents', {
            method: 'POST',
            body: input,
            idempotencyKey,
            isFinancialMutation: true,
          })
        ).data,
      list: async (params) =>
        (await this.http.request<Record<string, unknown>[]>('/agents', { query: { ...params } })).data,
      get: async (id) => (await this.http.request<Record<string, unknown>>(`/agents/${id}`)).data,
      update: async (id, input) =>
        (await this.http.request<Record<string, unknown>>(`/agents/${id}`, { method: 'PATCH', body: input })).data,
      getHistory: async (id) => (await this.http.request<Record<string, unknown>>(`/agents/${id}/history`)).data,
      getTransactions: async (id) =>
        (await this.http.request<Record<string, unknown>[]>(`/agents/${id}/transactions`)).data,
    };

    this.policies = {
      create: async (agentUuid, input) =>
        (
          await this.http.request<Record<string, unknown>>(`/agents/${agentUuid}/policies`, {
            method: 'POST',
            body: input,
            isFinancialMutation: true,
          })
        ).data,
      listForAgent: async (agentUuid) =>
        (await this.http.request<Record<string, unknown>[]>(`/agents/${agentUuid}/policies`)).data,
      get: async (id) => (await this.http.request<Record<string, unknown>>(`/policies/${id}`)).data,
      update: async (id, input) =>
        (
          await this.http.request<Record<string, unknown>>(`/policies/${id}`, {
            method: 'PATCH',
            body: input,
            isFinancialMutation: true,
          })
        ).data,
      revoke: async (id) =>
        (
          await this.http.request<Record<string, unknown>>(`/policies/${id}/revoke`, {
            method: 'POST',
            isFinancialMutation: true,
          })
        ).data,
      evaluate: async (id, input) =>
        (
          await this.http.request<PolicyEvaluationResponse>(`/policies/${id}/check`, {
            method: 'POST',
            body: input,
          })
        ).data,
    };

    const agreementAction = (id: string, action: string) =>
      this.http
        .request<Record<string, unknown>>(`/agreements/${id}/${action}`, {
          method: 'POST',
          isFinancialMutation: true,
        })
        .then((r) => r.data);

    this.agreements = {
      create: async (input, idempotencyKey) =>
        (
          await this.http.request<Record<string, unknown>>('/agreements', {
            method: 'POST',
            body: input,
            idempotencyKey,
            isFinancialMutation: true,
          })
        ).data,
      list: async (params) =>
        (await this.http.request<Record<string, unknown>[]>('/agreements', { query: { ...params } })).data,
      get: async (id) => (await this.http.request<Record<string, unknown>>(`/agreements/${id}`)).data,
      fund: (id) => agreementAction(id, 'fund'),
      start: (id) => agreementAction(id, 'start'),
      submitEvidence: (id) => agreementAction(id, 'evidence'),
      approve: (id) => agreementAction(id, 'approve'),
      dispute: (id) => agreementAction(id, 'dispute'),
      resolve: (id) => agreementAction(id, 'resolve'),
    };

    this.escrows = {
      get: async (id) => (await this.http.request<Record<string, unknown>>(`/escrows/${id}`)).data,
      getHistory: async (id) => (await this.http.request<Record<string, unknown>>(`/escrows/${id}/history`)).data,
    };

    this.payments = {
      getProtocols: async () => (await this.http.request<Record<string, unknown>>('/payments/protocols')).data,
      getX402Supported: async () => (await this.http.request<Record<string, unknown>>('/x402/supported')).data,
      getMppCapabilities: async () => (await this.http.request<Record<string, unknown>>('/mpp/capabilities')).data,
      listIntents: async (params) =>
        (await this.http.request<Record<string, unknown>[]>('/payments/intents', { query: { ...params } })).data,
      getDemoEvidence: async () =>
        (await this.http.request<Record<string, unknown> | null>('/payments/demo-evidence')).data,
    };

    this.agentRuntime = {
      getDemoEvidence: async () =>
        (await this.http.request<Record<string, unknown> | null>('/agent-runtime/demo-evidence')).data,
    };

    this.receipts = {
      list: async (params) =>
        (await this.http.request<Record<string, unknown>[]>('/payments/receipts', { query: { ...params } })).data,
      get: async (receiptId) =>
        (await this.http.request<Record<string, unknown>>(`/payments/receipts/${receiptId}`)).data,
    };

    this.proofs = {
      getCapabilities: async () => (await this.http.request<Record<string, unknown>>('/crypto/capabilities')).data,
      getProofVerifierEvidence: async () =>
        (await this.http.request<Record<string, unknown> | null>('/crypto/proof-verifier/evidence')).data,
      verifySignedEvidence: async (input) =>
        (await this.http.request<Record<string, unknown>>('/evidence/verify', { method: 'POST', body: input })).data,
    };

    this.reputation = {
      getAgent: async (agentIdHex) =>
        (await this.http.request<AgentReputationProfile>(`/reputation/agents/${agentIdHex}`)).data,
      getScore: async (agentIdHex) =>
        (await this.http.request<ReputationScoreResult>(`/reputation/agents/${agentIdHex}/score`)).data,
      getRecords: async (agentIdHex, params) =>
        (
          await this.http.request<Record<string, unknown>[]>(`/reputation/agents/${agentIdHex}/records`, {
            query: { ...params },
          })
        ).data,
      getHistory: async (agentIdHex, params) =>
        (
          await this.http.request<Record<string, unknown>>(`/reputation/agents/${agentIdHex}/history`, {
            query: { ...params },
          })
        ).data,
      getRecord: async (recordIdHex) =>
        (await this.http.request<Record<string, unknown>>(`/reputation/records/${recordIdHex}`)).data,
      verifyRecord: async (recordIdHex) =>
        (await this.http.request<ReputationRecordVerification>(`/reputation/records/${recordIdHex}/verify`)).data,
      getLeaderboard: async (params) =>
        (await this.http.request<ReputationScoreResult[]>('/reputation/leaderboard', { query: { ...params } })).data,
      getIssuers: async () => (await this.http.request<Record<string, unknown>[]>('/reputation/issuers')).data,
      getMethodology: async () =>
        (await this.http.request<Record<string, unknown>>('/reputation/score-methodology')).data,
      getAnalytics: async () => (await this.http.request<Record<string, unknown>>('/reputation/analytics')).data,
      getHealth: async () => (await this.http.request<Record<string, unknown>>('/reputation/health')).data,
      getDemoEvidence: async () =>
        (await this.http.request<Record<string, unknown> | null>('/reputation/demo-evidence')).data,
    };

    this.transactions = {
      list: async (params) =>
        (await this.http.request<Record<string, unknown>[]>('/transactions', { query: { ...params } })).data,
      get: async (txHash) => (await this.http.request<Record<string, unknown>>(`/transactions/${txHash}`)).data,
      getEvents: async (params) =>
        (await this.http.request<Record<string, unknown>[]>('/events', { query: { ...params } })).data,
      getEvent: async (id) => (await this.http.request<Record<string, unknown>>(`/events/${id}`)).data,
    };

    this.network = {
      getInfo: async () => (await this.http.request<NetworkInfo>('/network')).data,
      getContracts: async () => (await this.http.request<ContractsInfo>('/contracts')).data,
      getIndexerStatus: async () => (await this.http.request<Record<string, unknown>>('/indexer/status')).data,
      getIndexerCursor: async () => (await this.http.request<Record<string, unknown>[]>('/indexer/cursor')).data,
    };

    this.health = {
      check: async () => (await this.http.request<Record<string, unknown>>('/health')).data,
      ready: async () => {
        const rootBase = this.http.baseUrl.replace(/\/api\/v1$/, '');
        const res = await fetch(`${rootBase}/ready`, { headers: { Accept: 'application/json' } });
        return (await res.json()) as Record<string, unknown>;
      },
    };
  }
}
