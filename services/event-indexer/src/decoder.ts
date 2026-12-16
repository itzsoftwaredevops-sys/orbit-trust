import { scValToNative, type xdr } from '@orbit-trust/stellar-client';

export const KNOWN_CONTRACT_EVENTS = new Set([
  // AgentRegistry
  'agent_registered',
  'agent_updated',
  'ownership_transferred',
  'agent_suspended',
  'agent_reactivated',
  'agent_revoked',
  'agent_key_rotated',
  // PolicyManager
  'policy_created',
  'policy_updated',
  'policy_paused',
  'policy_activated',
  'policy_revoked',
  'spend_authorized',
  'spend_recorded',
  'reservation_released',
  // TrustEscrow
  'agreement_created',
  'escrow_funded',
  'execution_started',
  'evidence_submitted',
  'evidence_verified',
  'delivery_approved',
  'payment_released',
  'escrow_refunded',
  'agreement_cancelled',
  'dispute_raised',
  'dispute_resolved',
  // ProofVerifier
  'circuit_registered',
  'circuit_revoked',
  'proof_verified',
  // ReputationRegistry
  'registry_initialized',
  'registry_configuration_updated',
  'issuer_authorized',
  'issuer_suspended',
  'issuer_revoked',
  'reputation_record_created',
  'reputation_record_superseded',
  'agent_reputation_updated',
]);

export interface NormalizedContractEvent {
  eventUid: string;
  network: 'testnet';
  contractId: string;
  contractName: string;
  eventType: string;
  txHash: string;
  ledgerSequence: number;
  ledgerClosedAt: string | null;
  pagingToken: string | null;
  topics: unknown[];
  payload: Record<string, unknown>;
}

/**
 * Recursively converts Soroban native values (BigInt, Uint8Array/Buffer, Map)
 * into deterministic JSON-safe primitives for PostgreSQL JSONB storage.
 */
export function toJsonSafe(value: unknown): unknown {
  if (typeof value === 'bigint') {
    return value.toString();
  }
  if (value instanceof Uint8Array || Buffer.isBuffer(value)) {
    return Buffer.from(value).toString('hex');
  }
  if (Array.isArray(value)) {
    return value.map(toJsonSafe);
  }
  if (value instanceof Map) {
    const obj: Record<string, unknown> = {};
    for (const [k, v] of value.entries()) {
      obj[String(k)] = toJsonSafe(v);
    }
    return obj;
  }
  if (value !== null && typeof value === 'object') {
    const obj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      obj[k] = toJsonSafe(v);
    }
    return obj;
  }
  return value;
}

export function buildDeterministicEventUid(
  network: 'testnet',
  contractId: string,
  rpcEventId: string
): string {
  return `${network}:${contractId}:${rpcEventId}`;
}

export interface RawSorobanEventInput {
  id: string;
  ledger: number;
  ledgerClosedAt?: string;
  txHash: string;
  pagingToken?: string;
  topic: xdr.ScVal[];
  value: xdr.ScVal;
}

export function decodeSorobanEvent(
  raw: RawSorobanEventInput,
  contractId: string,
  contractName: string
): NormalizedContractEvent {
  const decodedTopics = raw.topic.map((t) => toJsonSafe(scValToNative(t)));
  const rawPayload = toJsonSafe(scValToNative(raw.value));

  const firstTopic = typeof decodedTopics[0] === 'string' ? decodedTopics[0] : 'unknown_event';
  const normalizedType = firstTopic.toLowerCase();
  const eventType = KNOWN_CONTRACT_EVENTS.has(normalizedType)
    ? normalizedType
    : `unmapped:${normalizedType}`;

  const payload: Record<string, unknown> =
    rawPayload !== null && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? (rawPayload as Record<string, unknown>)
      : { value: rawPayload };

  return {
    eventUid: buildDeterministicEventUid('testnet', contractId, raw.id),
    network: 'testnet',
    contractId,
    contractName,
    eventType,
    txHash: raw.txHash,
    ledgerSequence: raw.ledger,
    ledgerClosedAt: raw.ledgerClosedAt ?? null,
    pagingToken: raw.pagingToken ?? raw.id,
    topics: decodedTopics,
    payload,
  };
}
