import { scValToNative, xdr } from '@stellar/stellar-sdk';

export const PINNED_TESTNET_RPC_URL = 'https://soroban-testnet.stellar.org';
export const EXPECTED_TESTNET_PASSPHRASE = 'Test SDF Network ; September 2015';
export const TESTNET_EXPLORER_TX_BASE = 'https://stellar.expert/explorer/testnet/tx';

export const HEX64_RE = /^[0-9a-f]{64}$/i;
const NON_NEG_INT_RE = /^[0-9]+$/;

export type VerificationState =
  | 'VERIFIED_LIVE'
  | 'VERIFIED_CONTRACT_STATE'
  | 'PARTIALLY_VERIFIED'
  | 'ARCHIVED_OUTSIDE_RPC_WINDOW'
  | 'LEDGER_MISMATCH'
  | 'NOT_FOUND'
  | 'FAILED'
  | 'LOOKUP_ERROR'
  | 'NETWORK_UNAVAILABLE'
  | 'NETWORK_UNHEALTHY'
  | 'NETWORK_MISMATCH'
  | 'UNVERIFIED';

export const ORBIT_CONTRACT_MAP: Record<string, string> = {
  CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP: 'AgentRegistry',
  CBC2XWMXXM4SGH35NDUAM6DO2NEB6KJPSYWJF3HZVINHHXHWWBSMJYR7: 'PolicyManager',
  CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX: 'TrustEscrow',
  CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV: 'ProofVerifier',
  CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5: 'ReputationRegistry',
};

/**
 * Per-contract allowlist of valid #[contractevent] topic names emitted by the
 * five deployed ORBIT TRUST Soroban contracts. Diagnostic topics (e.g. fn_call,
 * fn_return, error, core_metrics) and cross-contract spoofed topics are rejected.
 */
export const CONTRACT_ALLOWED_TOPICS: Record<string, readonly string[]> = {
  AgentRegistry: [
    'agent_registered',
    'agent_updated',
    'ownership_transferred',
    'agent_suspended',
    'agent_reactivated',
    'agent_revoked',
    'agent_key_rotated',
    'key_rotated',
  ],
  PolicyManager: [
    'policy_created',
    'policy_updated',
    'policy_paused',
    'policy_activated',
    'policy_revoked',
    'spend_authorized',
    'spend_recorded',
    'reservation_released',
  ],
  TrustEscrow: [
    'agreement_created',
    'escrow_funded',
    'execution_started',
    'evidence_submitted',
    'evidence_verified',
    'delivery_approved',
    'payment_released',
    'escrow_refunded',
    'refund_processed',
    'agreement_cancelled',
    'dispute_raised',
    'dispute_resolved',
  ],
  ProofVerifier: ['circuit_registered', 'circuit_revoked', 'proof_verified'],
  ReputationRegistry: [
    'registry_initialized',
    'registry_configuration_updated',
    'issuer_authorized',
    'issuer_suspended',
    'issuer_revoked',
    'reputation_record_created',
    'reputation_record_superseded',
    'agent_reputation_updated',
  ],
};

const OPERATION_LABELS: Record<string, string> = {
  agent_registered: 'Agent Registered',
  agent_updated: 'Agent Updated',
  ownership_transferred: 'Agent Ownership Transferred',
  agent_suspended: 'Agent Suspended',
  agent_reactivated: 'Agent Reactivated',
  agent_revoked: 'Agent Revoked',
  agent_key_rotated: 'Signing Key Rotated',
  key_rotated: 'Signing Key Rotated',
  policy_created: 'Spending Policy Created',
  policy_updated: 'Spending Policy Updated',
  policy_paused: 'Spending Policy Paused',
  policy_activated: 'Spending Policy Activated',
  policy_revoked: 'Spending Policy Revoked',
  spend_authorized: 'Spend Authorized',
  spend_recorded: 'Spend Recorded',
  reservation_released: 'Spending Reservation Released',
  agreement_created: 'Escrow Agreement Created',
  escrow_funded: 'Escrow Funded',
  execution_started: 'Execution Started',
  evidence_submitted: 'Evidence Submitted',
  evidence_verified: 'Evidence Verified',
  delivery_approved: 'Delivery Approved',
  payment_released: 'Escrow Payment Released',
  escrow_refunded: 'Escrow Refunded',
  agreement_cancelled: 'Agreement Cancelled',
  refund_processed: 'Refund Processed',
  dispute_raised: 'Dispute Raised',
  dispute_resolved: 'Dispute Resolved',
  proof_verified: 'Cryptographic Proof Verified',
  circuit_registered: 'ZK Circuit Registered',
  circuit_revoked: 'ZK Circuit Revoked',
  registry_initialized: 'Reputation Registry Initialized',
  registry_configuration_updated: 'Reputation Registry Configured',
  issuer_authorized: 'Reputation Issuer Authorized',
  issuer_suspended: 'Reputation Issuer Suspended',
  issuer_revoked: 'Reputation Issuer Revoked',
  reputation_record_created: 'Reputation Record Created',
  reputation_record_superseded: 'Reputation Record Superseded',
  agent_reputation_updated: 'Agent Reputation Updated',
};

export const EMPTY_STATE_MESSAGES = {
  BOUNDED_NO_MATCH:
    'No matching ORBIT TRUST activity was found in the recent ledger range checked. Historical evidence remains available below.',
  FULL_WINDOW_NO_MATCH:
    'No matching ORBIT TRUST activity was found within the current RPC retention window. Historical evidence remains available below.',
  RPC_UNAVAILABLE:
    'Recent activity could not be checked. Please retry when the network is available.',
  DISCOVERY_INCOMPLETE:
    'Some recent activity may be unavailable because the verification query reached its current limit.',
} as const;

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
  type?: string;
  contractId: string;
  ledger: number;
  ledgerClosedAt?: string;
  txHash: string;
  inSuccessfulContractCall?: boolean | null;
  topic?: string[];
}

export interface RpcTransactionResponse {
  status: string;
  ledger?: number;
  txHash?: string;
  hash?: string;
}

export interface RecentActivityItem {
  txHash: string;
  operationType: string;
  eventTopic: string;
  contract: string;
  contractId: string;
  eventLedger: number;
  verifiedLedger: number | null;
  ledger: number | null;
  closedAt: string | null;
  verificationState: VerificationState;
  rpcHealthAtCheck: string;
  diagnostic: string | null;
  checkedAt: string;
  explorerUrl: string;
}

export interface ScannedLedgerRange {
  startLedger: number;
  endLedger: number;
  pagesFetched: number;
  truncated: boolean;
}

export type RecentActivityEmptyStateKind =
  | 'NONE'
  | 'BOUNDED_NO_MATCH'
  | 'FULL_WINDOW_NO_MATCH'
  | 'RPC_UNAVAILABLE'
  | 'DISCOVERY_INCOMPLETE';

export interface RecentActivityMeta {
  searchStartLedger: number | null;
  searchEndLedger: number | null;
  scannedRanges: ScannedLedgerRange[];
  ledgersScanned: number;
  pagesFetched: number;
  maxPagesLimit: number;
  paginationTruncated: boolean;
  completed: boolean;
  coveredFullRetentionWindow: boolean;
  duplicateEventsSkipped: number;
  rejectedEventsCount: number;
  uniqueTransactionsDiscovered: number;
  emptyStateKind: RecentActivityEmptyStateKind;
  emptyStateMessage: string | null;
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
  rpcHealthAtCheck: string;
  diagnostic: string | null;
  evidencePath: string;
  explorerUrl: string;
}

export interface ContractCounterStatus {
  key: 'agentCount' | 'agreementCount' | 'verificationCount';
  contract: 'AgentRegistry' | 'TrustEscrow' | 'ProofVerifier';
  label: string;
  count: number | null;
  state: VerificationState;
  error: string | null;
}

export interface ContractStateSummary {
  state: VerificationState;
  checkedAt: string;
  latestLedger: number | null;
  agentCount: number | null;
  agreementCount: number | null;
  verificationCount: number | null;
  verifiedCount: number;
  totalCount: number;
  summary: string;
  contracts: ContractCounterStatus[];
  error: string | null;
}

export interface VerificationCacheMeta {
  cached: boolean;
  cachedAt: string;
  ageMs: number;
  ttlMs: number;
  forceCooldownMs: number;
  forcedRefresh: boolean;
  throttledForceRefresh: boolean;
}

export interface ChainVerificationReport {
  ok: boolean;
  degraded: boolean;
  verifiedAt: string;
  cache?: VerificationCacheMeta;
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
  recentActivityMeta: RecentActivityMeta;
  recentActivityError: string | null;
  historicalMilestones: HistoricalMilestoneResult[];
  /** Backward-compatible alias for earlier consumers */
  transactions: HistoricalMilestoneResult[];
}

export interface RecentActivityDiscoveryOptions {
  chunkLedgerSpan?: number;
  maxChunks?: number;
  pageLimit?: number;
  maxPagesPerChunk?: number;
  maxTotalPages?: number;
  maxResults?: number;
}

export interface ChainVerifierDeps {
  rpcCall: <T>(method: string, params?: Record<string, unknown>) => Promise<T>;
  fetchJson: (url: string, timeoutMs?: number) => Promise<{ json: Record<string, unknown>; latencyMs: number }>;
  readContractState: () => Promise<{
    latestLedger: number | null;
    agentCount: number | null;
    agreementCount: number | null;
    verificationCount: number | null;
    errors?: {
      agentCount?: string;
      agreementCount?: string;
      verificationCount?: string;
    };
  }>;
  apiV1Base: string;
  now?: () => Date;
  discovery?: RecentActivityDiscoveryOptions;
}

const DEFAULT_DISCOVERY: Required<RecentActivityDiscoveryOptions> = {
  chunkLedgerSpan: 10_000,
  maxChunks: 4,
  pageLimit: 50,
  maxPagesPerChunk: 2,
  maxTotalPages: 8,
  maxResults: 6,
};

function isPositiveSafeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isNonNegativeSafeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function normalizeHex64(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!HEX64_RE.test(trimmed)) return null;
  return trimmed.toLowerCase();
}

export function parseValidCounterValue(value: unknown): number | null {
  if (typeof value === 'number') {
    return isNonNegativeSafeInt(value) ? value : null;
  }
  if (typeof value === 'bigint') {
    return value >= 0n && value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(value) : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!NON_NEG_INT_RE.test(trimmed)) return null;
    try {
      const big = BigInt(trimmed);
      return big >= 0n && big <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(big) : null;
    } catch {
      return null;
    }
  }
  return null;
}

export function decodeEventTopicName(topicBase64?: string): string {
  if (!topicBase64 || typeof topicBase64 !== 'string') return '';
  try {
    const decoded = scValToNative(xdr.ScVal.fromXDR(topicBase64, 'base64'));
    return typeof decoded === 'string' && decoded.trim() ? decoded.trim() : '';
  } catch {
    return '';
  }
}

export function humanizeOperation(topic: string): string {
  if (OPERATION_LABELS[topic]) return OPERATION_LABELS[topic];
  const cleaned = topic.replace(/_/g, ' ').trim();
  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : 'Contract Operation';
}

function isAllowedContractTopic(contractName: string, topic: string): boolean {
  if (!topic) return false;
  const allowed = CONTRACT_ALLOWED_TOPICS[contractName];
  return Array.isArray(allowed) && allowed.includes(topic);
}

function sanitizeRpcDiagnostic(message: string): string {
  return message.replace(/[\r\n]+/g, ' ').trim().slice(0, 220);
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

function buildEmptyMeta(
  maxPagesLimit: number,
  emptyStateKind: RecentActivityEmptyStateKind,
  emptyStateMessage: string | null,
  completed = false
): RecentActivityMeta {
  return {
    searchStartLedger: null,
    searchEndLedger: null,
    scannedRanges: [],
    ledgersScanned: 0,
    pagesFetched: 0,
    maxPagesLimit,
    paginationTruncated: false,
    completed,
    coveredFullRetentionWindow: false,
    duplicateEventsSkipped: 0,
    rejectedEventsCount: 0,
    uniqueTransactionsDiscovered: 0,
    emptyStateKind,
    emptyStateMessage,
  };
}

function computeTotalLedgersScanned(ranges: ScannedLedgerRange[]): number {
  return ranges.reduce((sum, r) => sum + Math.max(0, r.endLedger - r.startLedger + 1), 0);
}

export async function runChainVerification(
  deps: ChainVerifierDeps
): Promise<ChainVerificationReport> {
  const verifiedAt = (deps.now ? deps.now() : new Date()).toISOString();
  const apiV1Base = deps.apiV1Base.replace(/\/+$/, '');
  const apiRoot = apiV1Base.replace(/\/api\/v1$/, '');
  const disc: Required<RecentActivityDiscoveryOptions> = {
    chunkLedgerSpan: Math.max(1, deps.discovery?.chunkLedgerSpan ?? DEFAULT_DISCOVERY.chunkLedgerSpan),
    maxChunks: Math.max(1, deps.discovery?.maxChunks ?? DEFAULT_DISCOVERY.maxChunks),
    pageLimit: Math.max(1, Math.min(200, deps.discovery?.pageLimit ?? DEFAULT_DISCOVERY.pageLimit)),
    maxPagesPerChunk: Math.max(1, deps.discovery?.maxPagesPerChunk ?? DEFAULT_DISCOVERY.maxPagesPerChunk),
    maxTotalPages: Math.max(1, deps.discovery?.maxTotalPages ?? DEFAULT_DISCOVERY.maxTotalPages),
    maxResults: Math.max(1, deps.discovery?.maxResults ?? DEFAULT_DISCOVERY.maxResults),
  };

  // 1. Live Stellar Testnet RPC Health & Network Identity (Finding 14.5.1-01)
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

  let rpcBoundariesValid = false;

  try {
    const t0 = Date.now();
    const [health, network] = await Promise.all([
      deps.rpcCall<{
        status?: unknown;
        latestLedger?: unknown;
        oldestLedger?: unknown;
        ledgerRetentionWindow?: unknown;
      }>('getHealth'),
      deps.rpcCall<{ protocolVersion?: unknown; passphrase?: unknown }>('getNetwork'),
    ]);

    stellarRpc.reachable = true;
    stellarRpc.latencyMs = Date.now() - t0;

    const rawPassphrase =
      typeof network?.passphrase === 'string' && network.passphrase.trim()
        ? network.passphrase.trim()
        : null;
    const rawStatus =
      typeof health?.status === 'string' && health.status.trim() ? health.status.trim() : null;
    const latestLedger = isPositiveSafeInt(health?.latestLedger) ? health.latestLedger : null;
    const oldestLedger = isPositiveSafeInt(health?.oldestLedger) ? health.oldestLedger : null;
    const retentionWindow = isPositiveSafeInt(health?.ledgerRetentionWindow)
      ? health.ledgerRetentionWindow
      : null;
    const protocolVersion = isPositiveSafeInt(network?.protocolVersion)
      ? network.protocolVersion
      : null;

    stellarRpc.passphrase = rawPassphrase;
    stellarRpc.status = rawStatus ?? 'MISSING';
    stellarRpc.latestLedger = latestLedger;
    stellarRpc.oldestLedger = oldestLedger;
    stellarRpc.ledgerRetentionWindow = retentionWindow;
    stellarRpc.protocolVersion = protocolVersion;

    if (rawPassphrase !== null && rawPassphrase !== EXPECTED_TESTNET_PASSPHRASE) {
      stellarRpc.networkMatchesTestnet = false;
      stellarRpc.state = 'NETWORK_MISMATCH';
      stellarRpc.error = `Unexpected network passphrase: ${sanitizeRpcDiagnostic(rawPassphrase)}`;
    } else {
      const boundariesOk =
        latestLedger !== null &&
        oldestLedger !== null &&
        retentionWindow !== null &&
        oldestLedger <= latestLedger &&
        latestLedger - oldestLedger + 1 <= retentionWindow * 2;
      const metadataOk =
        rawPassphrase === EXPECTED_TESTNET_PASSPHRASE &&
        rawStatus !== null &&
        protocolVersion !== null &&
        boundariesOk;

      if (!metadataOk) {
        stellarRpc.networkMatchesTestnet = rawPassphrase === EXPECTED_TESTNET_PASSPHRASE;
        stellarRpc.state = 'UNVERIFIED';
        const issues: string[] = [];
        if (rawPassphrase === null) issues.push('missing network passphrase');
        if (rawStatus === null) issues.push('missing health status');
        if (protocolVersion === null) issues.push('invalid protocol version');
        if (latestLedger === null) issues.push('invalid latest ledger');
        if (oldestLedger === null) issues.push('invalid oldest ledger');
        if (retentionWindow === null) issues.push('invalid retention window');
        if (latestLedger !== null && oldestLedger !== null && oldestLedger > latestLedger) {
          issues.push('oldest ledger exceeds latest ledger');
        }
        if (
          latestLedger !== null &&
          oldestLedger !== null &&
          retentionWindow !== null &&
          oldestLedger <= latestLedger &&
          latestLedger - oldestLedger + 1 > retentionWindow * 2
        ) {
          issues.push('ledger span inconsistent with retention window');
        }
        stellarRpc.error = `Malformed RPC response: ${issues.join(', ')}`;
      } else {
        stellarRpc.networkMatchesTestnet = true;
        rpcBoundariesValid = true;
        if (rawStatus.toLowerCase() !== 'healthy') {
          stellarRpc.state = 'NETWORK_UNHEALTHY';
          stellarRpc.error = `RPC reported non-healthy status: ${sanitizeRpcDiagnostic(rawStatus)}`;
        } else {
          stellarRpc.state = 'VERIFIED_LIVE';
        }
      }
    }
  } catch (err) {
    stellarRpc.reachable = false;
    stellarRpc.state = 'NETWORK_UNAVAILABLE';
    stellarRpc.status = 'UNAVAILABLE';
    stellarRpc.error = sanitizeRpcDiagnostic(
      err instanceof Error ? err.message : 'Unable to reach Stellar Testnet RPC'
    );
  }

  // Allow downstream read checks on VERIFIED_LIVE or NETWORK_UNHEALTHY (preserving
  // independently verified transaction evidence with degraded RPC provenance).
  const canQueryChain =
    stellarRpc.reachable &&
    stellarRpc.networkMatchesTestnet &&
    rpcBoundariesValid &&
    (stellarRpc.state === 'VERIFIED_LIVE' || stellarRpc.state === 'NETWORK_UNHEALTHY');

  // 2. Bounded Recent ORBIT TRUST Contract Event Discovery + Strict Correlation (Findings 14.5.1-02 & 14.5.1-03)
  const recentActivity: RecentActivityItem[] = [];
  let recentActivityError: string | null = null;
  let recentActivityMeta: RecentActivityMeta = buildEmptyMeta(
    disc.maxTotalPages,
    'RPC_UNAVAILABLE',
    EMPTY_STATE_MESSAGES.RPC_UNAVAILABLE,
    false
  );

  if (canQueryChain && stellarRpc.latestLedger !== null && stellarRpc.oldestLedger !== null) {
    const latest = stellarRpc.latestLedger;
    const oldest = stellarRpc.oldestLedger;
    const contractIds = Object.keys(ORBIT_CONTRACT_MAP);
    const discoveredByTx = new Map<string, { ev: RpcEventRecord; topic: string; txHash: string }>();
    const scannedRanges: ScannedLedgerRange[] = [];

    let pagesFetched = 0;
    let duplicateEventsSkipped = 0;
    let rejectedEventsCount = 0;
    let paginationTruncated = false;
    let completed = true;
    let minStart: number | null = null;
    let maxEnd: number | null = null;
    let reachedOldestLedger = false;

    try {
      for (let i = 0; i < disc.maxChunks; i++) {
        if (pagesFetched >= disc.maxTotalPages) {
          paginationTruncated = true;
          completed = false;
          break;
        }
        const chunkEnd = latest - i * disc.chunkLedgerSpan;
        const chunkStart = Math.max(oldest, chunkEnd - disc.chunkLedgerSpan + 1);
        if (chunkStart > chunkEnd) break;

        let chunkPages = 0;
        let chunkTruncated = false;
        let cursor: string | null = null;
        const seenCursors = new Set<string>();

        while (chunkPages < disc.maxPagesPerChunk && pagesFetched < disc.maxTotalPages) {
          const params: Record<string, unknown> = cursor
            ? {
                filters: [{ type: 'contract', contractIds }],
                pagination: { limit: disc.pageLimit, cursor },
              }
            : {
                startLedger: chunkStart,
                // Stellar RPC getEvents treats startLedger as inclusive and endLedger as exclusive.
                endLedger: chunkEnd + 1,
                filters: [{ type: 'contract', contractIds }],
                pagination: { limit: disc.pageLimit },
              };

          const evRes = await deps.rpcCall<{ events?: RpcEventRecord[]; cursor?: string }>(
            'getEvents',
            params
          );
          pagesFetched += 1;
          chunkPages += 1;

          const events = Array.isArray(evRes?.events) ? evRes.events : [];
          let exceededChunkUpperBound = false;
          for (const ev of events) {
            if (!ev || typeof ev !== 'object') {
              rejectedEventsCount += 1;
              continue;
            }
            // Cursor-based pagination omits startLedger/endLedger and may advance into a
            // newer chunk already scanned; stop this chunk cleanly without rejecting or duplicating.
            if (cursor && isPositiveSafeInt(ev.ledger) && ev.ledger > chunkEnd) {
              exceededChunkUpperBound = true;
              break;
            }
            const normalizedHash = normalizeHex64(ev.txHash);
            const contractName = ORBIT_CONTRACT_MAP[ev.contractId];
            const validLedger =
              isPositiveSafeInt(ev.ledger) && ev.ledger >= chunkStart && ev.ledger <= chunkEnd;
            const validType = ev.type === undefined || ev.type === 'contract';
            const validCallStatus = ev.inSuccessfulContractCall !== false;
            const topic =
              Array.isArray(ev.topic) && ev.topic.length > 0 ? decodeEventTopicName(ev.topic[0]) : '';
            const validTopic = Boolean(contractName && isAllowedContractTopic(contractName, topic));

            if (!normalizedHash || !contractName || !validLedger || !validType || !validCallStatus || !validTopic) {
              rejectedEventsCount += 1;
              continue;
            }

            if (discoveredByTx.has(normalizedHash)) {
              duplicateEventsSkipped += 1;
              continue;
            }

            discoveredByTx.set(normalizedHash, { ev, topic, txHash: normalizedHash });
          }

          if (exceededChunkUpperBound) {
            break;
          }

          const nextCursor =
            typeof evRes?.cursor === 'string' && evRes.cursor.trim() ? evRes.cursor.trim() : null;
          if (!nextCursor || events.length < disc.pageLimit || seenCursors.has(nextCursor)) {
            break;
          }
          if (chunkPages >= disc.maxPagesPerChunk || pagesFetched >= disc.maxTotalPages) {
            chunkTruncated = true;
            paginationTruncated = true;
            break;
          }
          seenCursors.add(nextCursor);
          cursor = nextCursor;
        }

        scannedRanges.push({
          startLedger: chunkStart,
          endLedger: chunkEnd,
          pagesFetched: chunkPages,
          truncated: chunkTruncated,
        });
        minStart = minStart === null ? chunkStart : Math.min(minStart, chunkStart);
        maxEnd = maxEnd === null ? chunkEnd : Math.max(maxEnd, chunkEnd);

        if (chunkStart <= oldest) {
          reachedOldestLedger = true;
          break;
        }
        // Only stop early if we already discovered plenty of candidates without truncating this chunk
        if (discoveredByTx.size >= disc.maxResults && !chunkTruncated) {
          break;
        }
      }
    } catch (err) {
      completed = false;
      recentActivityError = sanitizeRpcDiagnostic(
        err instanceof Error ? err.message : 'Unable to query recent ORBIT TRUST contract events'
      );
    }

    const newest = [...discoveredByTx.values()]
      .sort((a, b) => b.ev.ledger - a.ev.ledger)
      .slice(0, disc.maxResults);

    const verifiedRows = await Promise.all(
      newest.map(async ({ ev, topic, txHash }): Promise<RecentActivityItem> => {
        const contract = ORBIT_CONTRACT_MAP[ev.contractId] ?? 'Unknown';
        const baseItem: RecentActivityItem = {
          txHash,
          operationType: humanizeOperation(topic),
          eventTopic: topic,
          contract,
          contractId: ev.contractId,
          eventLedger: ev.ledger,
          verifiedLedger: null,
          ledger: null,
          closedAt: typeof ev.ledgerClosedAt === 'string' && ev.ledgerClosedAt.trim() ? ev.ledgerClosedAt : null,
          verificationState: 'UNVERIFIED',
          rpcHealthAtCheck: stellarRpc.status,
          diagnostic: null,
          checkedAt: verifiedAt,
          explorerUrl: `${TESTNET_EXPLORER_TX_BASE}/${txHash}`,
        };

        try {
          const tx = await deps.rpcCall<RpcTransactionResponse>('getTransaction', {
            hash: txHash,
          });
          const returnedHashRaw = tx?.txHash ?? tx?.hash;
          const returnedHash = returnedHashRaw !== undefined ? normalizeHex64(returnedHashRaw) : null;
          if (returnedHashRaw !== undefined && returnedHash !== txHash) {
            return {
              ...baseItem,
              verificationState: 'UNVERIFIED',
              diagnostic: 'RPC returned a mismatched transaction hash',
            };
          }

          if (tx?.status === 'FAILED') {
            return {
              ...baseItem,
              verifiedLedger: isPositiveSafeInt(tx.ledger) ? tx.ledger : null,
              ledger: isPositiveSafeInt(tx.ledger) ? tx.ledger : null,
              verificationState: 'FAILED',
              diagnostic: 'Transaction failed on-chain',
            };
          }
          if (tx?.status === 'NOT_FOUND') {
            return {
              ...baseItem,
              verificationState: 'NOT_FOUND',
              diagnostic: 'Transaction not found by RPC lookup',
            };
          }
          if (tx?.status === 'SUCCESS') {
            if (!isPositiveSafeInt(tx.ledger)) {
              return {
                ...baseItem,
                verificationState: 'UNVERIFIED',
                diagnostic: 'RPC returned SUCCESS without a valid positive ledger sequence',
              };
            }
            if (tx.ledger !== ev.ledger) {
              return {
                ...baseItem,
                verifiedLedger: tx.ledger,
                ledger: null,
                verificationState: 'LEDGER_MISMATCH',
                diagnostic: `Event ledger ${ev.ledger} does not match RPC transaction ledger ${tx.ledger}`,
              };
            }
            return {
              ...baseItem,
              verifiedLedger: tx.ledger,
              ledger: tx.ledger,
              verificationState: 'VERIFIED_LIVE',
              diagnostic: null,
            };
          }
          return {
            ...baseItem,
            verificationState: 'UNVERIFIED',
            diagnostic: `Unexpected RPC transaction status: ${sanitizeRpcDiagnostic(String(tx?.status ?? 'missing'))}`,
          };
        } catch (err) {
          return {
            ...baseItem,
            verificationState: 'LOOKUP_ERROR',
            diagnostic: sanitizeRpcDiagnostic(
              err instanceof Error ? err.message : 'Transaction lookup failed'
            ),
          };
        }
      })
    );
    recentActivity.push(...verifiedRows);

    const coveredFullRetentionWindow =
      completed &&
      !paginationTruncated &&
      reachedOldestLedger &&
      minStart !== null &&
      maxEnd !== null &&
      minStart <= oldest &&
      maxEnd >= latest;

    let emptyStateKind: RecentActivityEmptyStateKind = 'NONE';
    let emptyStateMessage: string | null = null;
    if (recentActivity.length === 0) {
      if (!completed || paginationTruncated) {
        emptyStateKind = 'DISCOVERY_INCOMPLETE';
        emptyStateMessage = EMPTY_STATE_MESSAGES.DISCOVERY_INCOMPLETE;
      } else if (coveredFullRetentionWindow) {
        emptyStateKind = 'FULL_WINDOW_NO_MATCH';
        emptyStateMessage = EMPTY_STATE_MESSAGES.FULL_WINDOW_NO_MATCH;
      } else {
        emptyStateKind = 'BOUNDED_NO_MATCH';
        emptyStateMessage = EMPTY_STATE_MESSAGES.BOUNDED_NO_MATCH;
      }
    }

    recentActivityMeta = {
      searchStartLedger: minStart,
      searchEndLedger: maxEnd,
      scannedRanges,
      ledgersScanned: computeTotalLedgersScanned(scannedRanges),
      pagesFetched,
      maxPagesLimit: disc.maxTotalPages,
      paginationTruncated,
      completed,
      coveredFullRetentionWindow,
      duplicateEventsSkipped,
      rejectedEventsCount,
      uniqueTransactionsDiscovered: discoveredByTx.size,
      emptyStateKind,
      emptyStateMessage,
    };
  } else if (stellarRpc.state === 'NETWORK_MISMATCH') {
    recentActivityMeta = buildEmptyMeta(
      disc.maxTotalPages,
      'RPC_UNAVAILABLE',
      EMPTY_STATE_MESSAGES.RPC_UNAVAILABLE,
      false
    );
  } else if (stellarRpc.state === 'UNVERIFIED') {
    recentActivityMeta = buildEmptyMeta(
      disc.maxTotalPages,
      'RPC_UNAVAILABLE',
      EMPTY_STATE_MESSAGES.RPC_UNAVAILABLE,
      false
    );
  }

  // 3. Independent Read-Only Contract-State Verification (Finding 14.5.1-04)
  const fallbackContractState: VerificationState =
    stellarRpc.state === 'NETWORK_UNAVAILABLE'
      ? 'NETWORK_UNAVAILABLE'
      : stellarRpc.state === 'NETWORK_MISMATCH'
        ? 'NETWORK_MISMATCH'
        : stellarRpc.state === 'UNVERIFIED'
          ? 'UNVERIFIED'
          : 'LOOKUP_ERROR';

  const makeUnavailableContracts = (state: VerificationState, reason: string | null): ContractCounterStatus[] => [
    { key: 'agentCount', contract: 'AgentRegistry', label: 'AgentRegistry Count', count: null, state, error: reason },
    { key: 'agreementCount', contract: 'TrustEscrow', label: 'TrustEscrow Count', count: null, state, error: reason },
    { key: 'verificationCount', contract: 'ProofVerifier', label: 'ProofVerifier Count', count: null, state, error: reason },
  ];

  const contractState: ContractStateSummary = {
    state: canQueryChain ? 'UNVERIFIED' : fallbackContractState,
    checkedAt: verifiedAt,
    latestLedger: null,
    agentCount: null,
    agreementCount: null,
    verificationCount: null,
    verifiedCount: 0,
    totalCount: 3,
    summary: '0 of 3 contract states verified.',
    contracts: makeUnavailableContracts(fallbackContractState, stellarRpc.error),
    error: stellarRpc.error,
  };

  if (canQueryChain) {
    try {
      const counts = await deps.readContractState();
      const specs: Array<{
        key: 'agentCount' | 'agreementCount' | 'verificationCount';
        contract: 'AgentRegistry' | 'TrustEscrow' | 'ProofVerifier';
        label: string;
        raw: unknown;
        err?: string;
      }> = [
        { key: 'agentCount', contract: 'AgentRegistry', label: 'AgentRegistry Count', raw: counts.agentCount, err: counts.errors?.agentCount },
        { key: 'agreementCount', contract: 'TrustEscrow', label: 'TrustEscrow Count', raw: counts.agreementCount, err: counts.errors?.agreementCount },
        { key: 'verificationCount', contract: 'ProofVerifier', label: 'ProofVerifier Count', raw: counts.verificationCount, err: counts.errors?.verificationCount },
      ];

      const statuses: ContractCounterStatus[] = specs.map((spec) => {
        const parsed = parseValidCounterValue(spec.raw);
        if (parsed !== null) {
          return {
            key: spec.key,
            contract: spec.contract,
            label: spec.label,
            count: parsed,
            state: 'VERIFIED_CONTRACT_STATE',
            error: null,
          };
        }
        return {
          key: spec.key,
          contract: spec.contract,
          label: spec.label,
          count: null,
          state: 'LOOKUP_ERROR',
          error: spec.err ? sanitizeRpcDiagnostic(spec.err) : 'Counter unavailable or malformed',
        };
      });

      const verifiedCount = statuses.filter((s) => s.state === 'VERIFIED_CONTRACT_STATE').length;
      contractState.latestLedger = isPositiveSafeInt(counts.latestLedger) ? counts.latestLedger : null;
      contractState.agentCount = statuses[0].count;
      contractState.agreementCount = statuses[1].count;
      contractState.verificationCount = statuses[2].count;
      contractState.contracts = statuses;
      contractState.verifiedCount = verifiedCount;
      contractState.totalCount = 3;

      if (verifiedCount === 3) {
        contractState.state = 'VERIFIED_CONTRACT_STATE';
        contractState.summary = '3 of 3 contract states independently verified.';
        contractState.error = null;
      } else if (verifiedCount > 0) {
        contractState.state = 'PARTIALLY_VERIFIED';
        contractState.summary = `${verifiedCount} of 3 contract states independently verified.`;
        const missing = statuses.filter((s) => s.count === null).map((s) => s.contract);
        contractState.error = `Unavailable: ${missing.join(', ')}`;
      } else {
        contractState.state = 'LOOKUP_ERROR';
        contractState.summary = '0 of 3 contract states verified.';
        contractState.error = 'Unable to read live Soroban contract counters';
      }
    } catch (err) {
      const msg = sanitizeRpcDiagnostic(
        err instanceof Error ? err.message : 'Unable to read live Soroban contract state'
      );
      contractState.state = 'LOOKUP_ERROR';
      contractState.verifiedCount = 0;
      contractState.summary = '0 of 3 contract states verified.';
      contractState.contracts = makeUnavailableContracts('LOOKUP_ERROR', msg);
      contractState.error = msg;
    }
  }

  // 4. Historical Milestones Verification (never overwrite historicalLedger or expectedLedger!)
  const oldestLedger = stellarRpc.oldestLedger;
  const historicalMilestones: HistoricalMilestoneResult[] = await Promise.all(
    FLAGSHIP_HISTORICAL_TXS.map(async (tx) => {
      const normalizedHash = tx.hash.toLowerCase();
      const explorerUrl = `${TESTNET_EXPLORER_TX_BASE}/${normalizedHash}`;
      const base = {
        ...tx,
        hash: normalizedHash,
        expectedLedger: tx.historicalLedger,
        verifiedLedger: null as number | null,
        ledger: null as number | null,
        rpcHealthAtCheck: stellarRpc.status,
        diagnostic: null as string | null,
        explorerUrl,
      };
      if (!stellarRpc.reachable) {
        return {
          ...base,
          verificationState: 'NETWORK_UNAVAILABLE' as const,
          rpcStatus: 'NETWORK_UNAVAILABLE',
          diagnostic: stellarRpc.error ?? 'RPC unavailable',
        };
      }
      if (!stellarRpc.networkMatchesTestnet) {
        return {
          ...base,
          verificationState: 'NETWORK_MISMATCH' as const,
          rpcStatus: 'NETWORK_MISMATCH',
          diagnostic: stellarRpc.error ?? 'RPC network passphrase mismatch',
        };
      }
      if (!rpcBoundariesValid) {
        return {
          ...base,
          verificationState: 'UNVERIFIED' as const,
          rpcStatus: 'UNVERIFIED',
          diagnostic: stellarRpc.error ?? 'Malformed RPC health boundaries',
        };
      }
      if (oldestLedger !== null && tx.historicalLedger < oldestLedger) {
        return {
          ...base,
          verificationState: 'ARCHIVED_OUTSIDE_RPC_WINDOW' as const,
          rpcStatus: 'ARCHIVED_OUTSIDE_RPC_WINDOW',
          diagnostic: null,
        };
      }
      try {
        const res = await deps.rpcCall<RpcTransactionResponse>('getTransaction', {
          hash: normalizedHash,
        });
        const returnedHashRaw = res?.txHash ?? res?.hash;
        const returnedHash = returnedHashRaw !== undefined ? normalizeHex64(returnedHashRaw) : null;
        if (returnedHashRaw !== undefined && returnedHash !== normalizedHash) {
          return {
            ...base,
            verificationState: 'UNVERIFIED' as const,
            rpcStatus: 'HASH_MISMATCH',
            diagnostic: 'RPC returned a mismatched transaction hash',
          };
        }
        if (res?.status === 'SUCCESS') {
          if (!isPositiveSafeInt(res.ledger)) {
            return {
              ...base,
              verificationState: 'UNVERIFIED' as const,
              rpcStatus: 'MALFORMED_LEDGER',
              diagnostic: 'RPC returned SUCCESS without a valid positive ledger sequence',
            };
          }
          if (res.ledger !== tx.historicalLedger) {
            return {
              ...base,
              verifiedLedger: res.ledger,
              ledger: null,
              verificationState: 'LEDGER_MISMATCH' as const,
              rpcStatus: 'LEDGER_MISMATCH',
              diagnostic: `Expected historical ledger ${tx.historicalLedger}, but RPC returned ledger ${res.ledger}`,
            };
          }
          return {
            ...base,
            verifiedLedger: res.ledger,
            ledger: res.ledger,
            verificationState: 'VERIFIED_LIVE' as const,
            rpcStatus: 'SUCCESS',
            diagnostic: null,
          };
        }
        if (res?.status === 'FAILED') {
          const failedLedger = isPositiveSafeInt(res.ledger) ? res.ledger : null;
          return {
            ...base,
            verifiedLedger: failedLedger,
            ledger: failedLedger,
            verificationState: 'FAILED' as const,
            rpcStatus: 'FAILED',
            diagnostic: 'Transaction failed on-chain',
          };
        }
        if (res?.status === 'NOT_FOUND') {
          return {
            ...base,
            verificationState: 'NOT_FOUND' as const,
            rpcStatus: 'NOT_FOUND',
            diagnostic: 'Transaction not found inside the current RPC retention window',
          };
        }
        return {
          ...base,
          verificationState: 'UNVERIFIED' as const,
          rpcStatus: res?.status || 'UNVERIFIED',
          diagnostic: `Unexpected RPC transaction status: ${sanitizeRpcDiagnostic(String(res?.status ?? 'missing'))}`,
        };
      } catch (err) {
        return {
          ...base,
          verificationState: 'LOOKUP_ERROR' as const,
          rpcStatus: 'LOOKUP_ERROR',
          diagnostic: sanitizeRpcDiagnostic(
            err instanceof Error ? err.message : 'Transaction lookup failed'
          ),
        };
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
    apiStack.error = sanitizeRpcDiagnostic(
      err instanceof Error ? err.message : 'Unable to reach read-only ORBIT TRUST API'
    );
  }

  const ok = stellarRpc.state === 'VERIFIED_LIVE';
  const hasRecentAnomaly = recentActivity.some((r) => r.verificationState !== 'VERIFIED_LIVE');
  const hasHistoricalAnomaly = historicalMilestones.some(
    (m) => m.verificationState === 'LEDGER_MISMATCH' || m.verificationState === 'FAILED'
  );
  const degraded =
    !ok ||
    !apiStack.reachable ||
    contractState.state !== 'VERIFIED_CONTRACT_STATE' ||
    !recentActivityMeta.completed ||
    recentActivityMeta.paginationTruncated ||
    hasRecentAnomaly ||
    hasHistoricalAnomaly;

  return {
    ok,
    degraded,
    verifiedAt,
    stellarRpc,
    apiStack,
    contractState,
    recentActivity,
    recentActivityMeta,
    recentActivityError,
    historicalMilestones,
    transactions: historicalMilestones,
  };
}

export interface CachedChainVerifierOptions {
  ttlMs?: number;
  forceCooldownMs?: number;
  nowMs?: () => number;
}

export function createCachedChainVerifier(
  depsFactory: () => ChainVerifierDeps,
  options: CachedChainVerifierOptions = {}
) {
  const ttlMs = options.ttlMs ?? 15_000;
  const forceCooldownMs = options.forceCooldownMs ?? 3_000;
  const nowMs = options.nowMs ?? (() => Date.now());
  let cachedEntry: { report: ChainVerificationReport; cachedAtMs: number; cachedAtIso: string } | null =
    null;

  return async function getReport(force = false): Promise<ChainVerificationReport> {
    const current = nowMs();
    if (cachedEntry) {
      const ageMs = Math.max(0, current - cachedEntry.cachedAtMs);
      const serveCache = (!force && ageMs < ttlMs) || (force && ageMs < forceCooldownMs);
      if (serveCache) {
        return {
          ...cachedEntry.report,
          cache: {
            cached: true,
            cachedAt: cachedEntry.cachedAtIso,
            ageMs,
            ttlMs,
            forceCooldownMs,
            forcedRefresh: force,
            throttledForceRefresh: force && ageMs < forceCooldownMs,
          },
        };
      }
    }

    const report = await runChainVerification(depsFactory());
    const completedAtMs = nowMs();
    const cachedAtIso = new Date(completedAtMs).toISOString();
    cachedEntry = { report, cachedAtMs: completedAtMs, cachedAtIso };
    return {
      ...report,
      cache: {
        cached: false,
        cachedAt: cachedAtIso,
        ageMs: 0,
        ttlMs,
        forceCooldownMs,
        forcedRefresh: force,
        throttledForceRefresh: false,
      },
    };
  };
}
