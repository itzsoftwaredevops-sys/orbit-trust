import { scValToNative, xdr } from '@stellar/stellar-sdk';

export const PINNED_TESTNET_RPC_URL = 'https://soroban-testnet.stellar.org';
export const EXPECTED_TESTNET_PASSPHRASE = 'Test SDF Network ; September 2015';
export const TESTNET_EXPLORER_TX_BASE = 'https://stellar.expert/explorer/testnet/tx';

export type VerificationState =
  | 'VERIFIED_LIVE'
  | 'VERIFIED_CONTRACT_STATE'
  | 'ARCHIVED_OUTSIDE_RPC_WINDOW'
  | 'NOT_FOUND'
  | 'FAILED'
  | 'LOOKUP_ERROR'
  | 'NETWORK_UNAVAILABLE'
  | 'NETWORK_MISMATCH'
  | 'UNVERIFIED';

export const ORBIT_CONTRACT_MAP: Record<string, string> = {
  CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP: 'AgentRegistry',
  CBC2XWMXXM4SGH35NDUAM6DO2NEB6KJPSYWJF3HZVINHHXHWWBSMJYR7: 'PolicyManager',
  CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX: 'TrustEscrow',
  CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV: 'ProofVerifier',
  CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5: 'ReputationRegistry',
};

const OPERATION_LABELS: Record<string, string> = {
  agent_registered: 'Agent Registered',
  agent_updated: 'Agent Updated',
  agent_suspended: 'Agent Suspended',
  agent_reactivated: 'Agent Reactivated',
  agent_revoked: 'Agent Revoked',
  key_rotated: 'Signing Key Rotated',
  policy_created: 'Spending Policy Created',
  policy_updated: 'Spending Policy Updated',
  policy_paused: 'Spending Policy Paused',
  policy_revoked: 'Spending Policy Revoked',
  spend_authorized: 'Spend Authorized',
  spend_recorded: 'Spend Recorded',
  agreement_created: 'Escrow Agreement Created',
  escrow_funded: 'Escrow Funded',
  execution_started: 'Execution Started',
  evidence_submitted: 'Evidence Submitted',
  evidence_verified: 'Evidence Verified',
  delivery_approved: 'Delivery Approved',
  payment_released: 'Escrow Payment Released',
  agreement_cancelled: 'Agreement Cancelled',
  refund_processed: 'Refund Processed',
  dispute_raised: 'Dispute Raised',
  dispute_resolved: 'Dispute Resolved',
  proof_verified: 'Cryptographic Proof Verified',
  circuit_registered: 'ZK Circuit Registered',
  reputation_record_created: 'Reputation Record Created',
  agent_reputation_updated: 'Agent Reputation Updated',
  issuer_authorized: 'Reputation Issuer Authorized',
};

export interface HistoricalMilestoneDef {
  id: string;
  label: string;
  contract: string;
  contractId: string;
  hash: string;
  historicalLedger: number;
  evidencePath: string;
}

export const FLAGSHIP_HISTORICAL_TXS: readonly HistoricalMilestoneDef[] = [
  {
    id: 'escrow-settlement',
    label: 'Phase 4 Escrow Release (1.0 XLM)',
    contract: 'TrustEscrow',
    contractId: 'CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX',
    hash: '5fdc7bdcf9e8bae118abe8e1821f4daa37a1cda8892db8d2ab067d7190f02b24',
    historicalLedger: 6278648,
    evidencePath: 'deployments/testnet/phase4-demo-evidence.json',
  },
  {
    id: 'proof-ed25519',
    label: 'Phase 5 Ed25519 Verification',
    contract: 'ProofVerifier',
    contractId: 'CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV',
    hash: '0052f51c50872ba9084225675c2e8000577b5aa33e299e3b3410ca68f4fd6a6e',
    historicalLedger: 6279249,
    evidencePath: 'deployments/testnet/proof-verifier-evidence.json',
  },
  {
    id: 'proof-mldsa44',
    label: 'Phase 5 ML-DSA-44 Verification',
    contract: 'ProofVerifier',
    contractId: 'CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV',
    hash: '48698a7e4be402be85ab2230b945297d7d7716ca05abc6aebfd1526890b394f0',
    historicalLedger: 6279251,
    evidencePath: 'deployments/testnet/proof-verifier-evidence.json',
  },
  {
    id: 'proof-groth16',
    label: 'Phase 5 Groth16 BN254 Proof',
    contract: 'ProofVerifier',
    contractId: 'CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV',
    hash: 'b806e16a99ca3e7cffa8b7563e2948ab0de05ca84e6e72e7417078a8ae5811ba',
    historicalLedger: 6279253,
    evidencePath: 'deployments/testnet/proof-verifier-evidence.json',
  },
  {
    id: 'x402-payment',
    label: 'Phase 6 x402 V2 Settlement (0.5 XLM)',
    contract: 'XLM SAC',
    contractId: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
    hash: '238d97d6a7b75064b3575d4a13d12c8d57d0dc915365dededd141e00c51840aa',
    historicalLedger: 6279526,
    evidencePath: 'deployments/testnet/phase6-payment-evidence.json',
  },
  {
    id: 'reputation-record',
    label: 'Phase 7 Reputation Completion',
    contract: 'ReputationRegistry',
    contractId: 'CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5',
    hash: 'e9d6657efd192a7c276fcf1b9fbe5675fd3709e1c1a86b2271e4729d63e6c57d',
    historicalLedger: 6279977,
    evidencePath: 'deployments/testnet/phase7-reputation-evidence.json',
  },
];

export interface RpcEventRecord {
  id?: string;
  contractId: string;
  ledger: number;
  ledgerClosedAt?: string;
  txHash: string;
  topic?: string[];
}

export interface RecentActivityItem {
  txHash: string;
  operationType: string;
  eventTopic: string;
  contract: string;
  contractId: string;
  ledger: number | null;
  closedAt: string | null;
  verificationState: VerificationState;
  checkedAt: string;
  explorerUrl: string;
}

export interface HistoricalMilestoneResult {
  id: string;
  label: string;
  contract: string;
  contractId: string;
  hash: string;
  historicalLedger: number;
  expectedLedger: number;
  verifiedLedger: number | null;
  ledger: number | null;
  verificationState: VerificationState;
  rpcStatus: string;
  evidencePath: string;
  explorerUrl: string;
}

export interface ContractStateSummary {
  state: VerificationState;
  checkedAt: string;
  latestLedger: number | null;
  agentCount: number | null;
  agreementCount: number | null;
  verificationCount: number | null;
  error: string | null;
}

export interface ChainVerificationReport {
  ok: boolean;
  verifiedAt: string;
  stellarRpc: {
    reachable: boolean;
    state: VerificationState;
    status: string;
    networkMatchesTestnet: boolean;
    latestLedger: number | null;
    oldestLedger: number | null;
    ledgerRetentionWindow: number | null;
    protocolVersion: number | null;
    passphrase: string | null;
    latencyMs: number | null;
    error: string | null;
  };
  apiStack: {
    reachable: boolean;
    database: string | null;
    network: string | null;
    latencyMs: number | null;
    contractCount: number | null;
    indexedEvents: number | null;
    confirmedReputationRecords: number | null;
    error: string | null;
  };
  contractState: ContractStateSummary;
  recentActivity: RecentActivityItem[];
  recentActivityError: string | null;
  historicalMilestones: HistoricalMilestoneResult[];
  /** Backward-compatible alias for earlier consumers */
  transactions: HistoricalMilestoneResult[];
}

export interface ChainVerifierDeps {
  rpcCall: <T>(method: string, params?: Record<string, unknown>) => Promise<T>;
  fetchJson: (url: string, timeoutMs?: number) => Promise<{ json: Record<string, unknown>; latencyMs: number }>;
  readContractState: () => Promise<{
    latestLedger: number | null;
    agentCount: number | null;
    agreementCount: number | null;
    verificationCount: number | null;
  }>;
  apiV1Base: string;
  now?: () => Date;
}

export function decodeEventTopicName(topicBase64?: string): string {
  if (!topicBase64) return 'contract_event';
  try {
    const decoded = scValToNative(xdr.ScVal.fromXDR(topicBase64, 'base64'));
    return typeof decoded === 'string' && decoded.trim() ? decoded.trim() : 'contract_event';
  } catch {
    return 'contract_event';
  }
}

export function humanizeOperation(topic: string): string {
  if (OPERATION_LABELS[topic]) return OPERATION_LABELS[topic];
  const cleaned = topic.replace(/_/g, ' ').trim();
  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : 'Contract Operation';
}

export async function defaultRpcCall<T>(
  method: string,
  params?: Record<string, unknown>
): Promise<T> {
  const res = await fetch(PINNED_TESTNET_RPC_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: method,
      method,
      ...(params ? { params } : {}),
    }),
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`RPC HTTP ${res.status}`);
  }
  const json = (await res.json()) as { result?: T; error?: { message?: string } };
  if (json.error || !json.result) {
    throw new Error(json.error?.message ?? `RPC error for ${method}`);
  }
  return json.result;
}

export async function defaultFetchJson(url: string, timeoutMs = 12_000) {
  const t0 = Date.now();
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), cache: 'no-store' });
  const latencyMs = Date.now() - t0;
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const json = (await res.json()) as Record<string, unknown>;
  return { json, latencyMs };
}

export async function runChainVerification(
  deps: ChainVerifierDeps
): Promise<ChainVerificationReport> {
  const verifiedAt = (deps.now ? deps.now() : new Date()).toISOString();
  const apiV1Base = deps.apiV1Base.replace(/\/+$/, '');
  const apiRoot = apiV1Base.replace(/\/api\/v1$/, '');

  // 1. Live Stellar Testnet RPC Health & Network Identity
  const stellarRpc: ChainVerificationReport['stellarRpc'] = {
    reachable: false,
    state: 'NETWORK_UNAVAILABLE',
    status: 'UNAVAILABLE',
    networkMatchesTestnet: false,
    latestLedger: null,
    oldestLedger: null,
    ledgerRetentionWindow: null,
    protocolVersion: null,
    passphrase: null,
    latencyMs: null,
    error: null,
  };

  try {
    const t0 = Date.now();
    const [health, network] = await Promise.all([
      deps.rpcCall<{
        status: string;
        latestLedger: number;
        oldestLedger: number;
        ledgerRetentionWindow: number;
      }>('getHealth'),
      deps.rpcCall<{ protocolVersion: number; passphrase: string }>('getNetwork'),
    ]);
    if (typeof health.latestLedger !== 'number' || typeof network.passphrase !== 'string') {
      throw new Error('Malformed RPC health or network response');
    }
    const matches = network.passphrase === EXPECTED_TESTNET_PASSPHRASE;
    stellarRpc.reachable = true;
    stellarRpc.status = health.status;
    stellarRpc.networkMatchesTestnet = matches;
    stellarRpc.state = matches ? 'VERIFIED_LIVE' : 'NETWORK_MISMATCH';
    stellarRpc.latestLedger = health.latestLedger;
    stellarRpc.oldestLedger = health.oldestLedger;
    stellarRpc.ledgerRetentionWindow = health.ledgerRetentionWindow;
    stellarRpc.protocolVersion = network.protocolVersion;
    stellarRpc.passphrase = network.passphrase;
    stellarRpc.latencyMs = Date.now() - t0;
    if (!matches) {
      stellarRpc.error = `Unexpected network passphrase: ${network.passphrase}`;
    }
  } catch (err) {
    stellarRpc.error =
      err instanceof Error ? err.message : 'Unable to reach Stellar Testnet RPC';
  }

  // 2. Bounded Recent ORBIT TRUST Contract Event Discovery + Independent getTransaction Verification
  const recentActivity: RecentActivityItem[] = [];
  let recentActivityError: string | null = null;

  if (stellarRpc.reachable && stellarRpc.networkMatchesTestnet && stellarRpc.latestLedger !== null) {
    const oldest = stellarRpc.oldestLedger ?? Math.max(1, stellarRpc.latestLedger - 32_000);
    const chunkSize = 8_000;
    const maxChunks = 4;
    const contractIds = Object.keys(ORBIT_CONTRACT_MAP);
    const discoveredByTx = new Map<string, RpcEventRecord>();

    try {
      for (let i = 0; i < maxChunks; i++) {
        const end = stellarRpc.latestLedger - i * chunkSize;
        const start = Math.max(oldest, end - chunkSize + 1);
        if (start > end) break;
        const evRes = await deps.rpcCall<{ events?: RpcEventRecord[] }>('getEvents', {
          startLedger: start,
          filters: [{ type: 'contract', contractIds }],
          pagination: { limit: 50 },
        });
        for (const ev of evRes.events ?? []) {
          if (!ev || typeof ev.txHash !== 'string' || !ORBIT_CONTRACT_MAP[ev.contractId]) {
            continue;
          }
          // Only collect events strictly inside the scanned upper bound and matching known contracts
          if (ev.ledger <= end && !discoveredByTx.has(ev.txHash)) {
            discoveredByTx.set(ev.txHash, ev);
          }
        }
        if (discoveredByTx.size >= 6 || start <= oldest) break;
      }

      const newest = [...discoveredByTx.values()]
        .sort((a, b) => b.ledger - a.ledger)
        .slice(0, 6);

      const verifiedRows = await Promise.all(
        newest.map(async (ev): Promise<RecentActivityItem> => {
          const eventTopic = decodeEventTopicName(ev.topic?.[0]);
          const contract = ORBIT_CONTRACT_MAP[ev.contractId] ?? 'Unknown';
          const baseItem: RecentActivityItem = {
            txHash: ev.txHash,
            operationType: humanizeOperation(eventTopic),
            eventTopic,
            contract,
            contractId: ev.contractId,
            ledger: null,
            closedAt: ev.ledgerClosedAt ?? null,
            verificationState: 'UNVERIFIED',
            checkedAt: verifiedAt,
            explorerUrl: `${TESTNET_EXPLORER_TX_BASE}/${ev.txHash}`,
          };

          try {
            const tx = await deps.rpcCall<{ status: string; ledger?: number }>('getTransaction', {
              hash: ev.txHash,
            });
            if (tx.status === 'SUCCESS' && typeof tx.ledger === 'number' && tx.ledger > 0) {
              return { ...baseItem, ledger: tx.ledger, verificationState: 'VERIFIED_LIVE' };
            }
            if (tx.status === 'FAILED') {
              return {
                ...baseItem,
                ledger: typeof tx.ledger === 'number' ? tx.ledger : null,
                verificationState: 'FAILED',
              };
            }
            if (tx.status === 'NOT_FOUND') {
              return { ...baseItem, verificationState: 'NOT_FOUND' };
            }
            return { ...baseItem, verificationState: 'UNVERIFIED' };
          } catch {
            return { ...baseItem, verificationState: 'LOOKUP_ERROR' };
          }
        })
      );
      recentActivity.push(...verifiedRows);
    } catch (err) {
      recentActivityError =
        err instanceof Error ? err.message : 'Unable to query recent ORBIT TRUST contract events';
    }
  }

  // 3. Fresh Read-Only Contract-State Verification (distinct from tx execution evidence)
  const contractState: ContractStateSummary = {
    state: stellarRpc.reachable
      ? stellarRpc.networkMatchesTestnet
        ? 'UNVERIFIED'
        : 'NETWORK_MISMATCH'
      : 'NETWORK_UNAVAILABLE',
    checkedAt: verifiedAt,
    latestLedger: null,
    agentCount: null,
    agreementCount: null,
    verificationCount: null,
    error: null,
  };

  if (stellarRpc.reachable && stellarRpc.networkMatchesTestnet) {
    try {
      const counts = await deps.readContractState();
      const anyVerified =
        counts.agentCount !== null ||
        counts.agreementCount !== null ||
        counts.verificationCount !== null;
      contractState.latestLedger = counts.latestLedger;
      contractState.agentCount = counts.agentCount;
      contractState.agreementCount = counts.agreementCount;
      contractState.verificationCount = counts.verificationCount;
      contractState.state = anyVerified ? 'VERIFIED_CONTRACT_STATE' : 'LOOKUP_ERROR';
      if (!anyVerified) {
        contractState.error = 'Unable to read live Soroban contract counters';
      }
    } catch (err) {
      contractState.state = 'LOOKUP_ERROR';
      contractState.error =
        err instanceof Error ? err.message : 'Unable to read live Soroban contract state';
    }
  }

  // 4. Historical Milestones Verification (never conflate historicalLedger with verifiedLedger!)
  const oldestLedger = stellarRpc.oldestLedger;
  const historicalMilestones: HistoricalMilestoneResult[] = await Promise.all(
    FLAGSHIP_HISTORICAL_TXS.map(async (tx) => {
      const explorerUrl = `${TESTNET_EXPLORER_TX_BASE}/${tx.hash}`;
      const base = {
        ...tx,
        expectedLedger: tx.historicalLedger,
        verifiedLedger: null as number | null,
        ledger: null as number | null,
        explorerUrl,
      };
      if (!stellarRpc.reachable) {
        return { ...base, verificationState: 'NETWORK_UNAVAILABLE' as const, rpcStatus: 'NETWORK_UNAVAILABLE' };
      }
      if (!stellarRpc.networkMatchesTestnet) {
        return { ...base, verificationState: 'NETWORK_MISMATCH' as const, rpcStatus: 'NETWORK_MISMATCH' };
      }
      if (oldestLedger !== null && tx.historicalLedger < oldestLedger) {
        return {
          ...base,
          verificationState: 'ARCHIVED_OUTSIDE_RPC_WINDOW' as const,
          rpcStatus: 'ARCHIVED_OUTSIDE_RPC_WINDOW',
        };
      }
      try {
        const res = await deps.rpcCall<{ status: string; ledger?: number }>('getTransaction', {
          hash: tx.hash,
        });
        if (res.status === 'SUCCESS' && typeof res.ledger === 'number' && res.ledger > 0) {
          return {
            ...base,
            verifiedLedger: res.ledger,
            ledger: res.ledger,
            verificationState: 'VERIFIED_LIVE' as const,
            rpcStatus: 'SUCCESS',
          };
        }
        if (res.status === 'FAILED') {
          return {
            ...base,
            verifiedLedger: typeof res.ledger === 'number' ? res.ledger : null,
            ledger: typeof res.ledger === 'number' ? res.ledger : null,
            verificationState: 'FAILED' as const,
            rpcStatus: 'FAILED',
          };
        }
        if (res.status === 'NOT_FOUND') {
          return { ...base, verificationState: 'NOT_FOUND' as const, rpcStatus: 'NOT_FOUND' };
        }
        return { ...base, verificationState: 'UNVERIFIED' as const, rpcStatus: res.status || 'UNVERIFIED' };
      } catch {
        return { ...base, verificationState: 'LOOKUP_ERROR' as const, rpcStatus: 'LOOKUP_ERROR' };
      }
    })
  );

  // 5. Independent Read-Only API + Neon Stack Probe
  const apiStack: ChainVerificationReport['apiStack'] = {
    reachable: false,
    database: null,
    network: null,
    latencyMs: null,
    contractCount: null,
    indexedEvents: null,
    confirmedReputationRecords: null,
    error: null,
  };

  try {
    const [readyRes, contractsRes, idxRes, repRes] = await Promise.all([
      deps.fetchJson(`${apiRoot}/ready`),
      deps.fetchJson(`${apiV1Base}/contracts`),
      deps.fetchJson(`${apiV1Base}/indexer/status`),
      deps.fetchJson(`${apiV1Base}/reputation/analytics`),
    ]);

    const contractsData = (
      contractsRes.json.data as { contracts?: Record<string, string> } | undefined
    )?.contracts;
    const idxData = idxRes.json.data as { totalIndexedEvents?: number } | undefined;
    const repData = repRes.json.data as { totalVerifiedRecords?: number } | undefined;

    apiStack.reachable = true;
    apiStack.database = typeof readyRes.json.database === 'string' ? readyRes.json.database : null;
    apiStack.network = typeof readyRes.json.network === 'string' ? readyRes.json.network : null;
    apiStack.latencyMs = readyRes.latencyMs;
    apiStack.contractCount = contractsData ? Object.keys(contractsData).length : null;
    apiStack.indexedEvents =
      typeof idxData?.totalIndexedEvents === 'number' ? idxData.totalIndexedEvents : null;
    apiStack.confirmedReputationRecords =
      typeof repData?.totalVerifiedRecords === 'number' ? repData.totalVerifiedRecords : null;
  } catch (err) {
    apiStack.error =
      err instanceof Error ? err.message : 'Unable to reach read-only ORBIT TRUST API';
  }

  return {
    ok: true,
    verifiedAt,
    stellarRpc,
    apiStack,
    contractState,
    recentActivity,
    recentActivityError,
    historicalMilestones,
    transactions: historicalMilestones,
  };
}
