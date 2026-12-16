import { createHash } from 'node:crypto';
import { Keypair } from '@orbit-trust/stellar-client';

export const EVIDENCE_SCHEMA_VERSION = '1.0.0' as const;
export const SIGNATURE_ALGORITHM_ED25519 = 'Ed25519' as const;

export interface StructuredResearchRecord {
  recordId: string;
  category: string;
  metric: string;
  value: string;
  sourceLabel: string;
}

export interface StructuredResearchDataset {
  taskId: string;
  agreementIdHex: string;
  topic: string;
  dataSourceType: 'SYNTHETIC_TEST_DATA';
  disclaimer: string;
  providerAgentIdHex: string;
  executedAt: string;
  records: StructuredResearchRecord[];
}

export interface SignedEvidenceEnvelope {
  schemaVersion: typeof EVIDENCE_SCHEMA_VERSION;
  algorithm: typeof SIGNATURE_ALGORITHM_ED25519;
  agreementIdHex: string;
  taskId: string;
  providerAgentIdHex: string;
  keyVersion: number;
  payload: StructuredResearchDataset;
  canonicalPayloadHash: string;
  signatureHex: string;
}

export interface EvidenceVerificationExpectations {
  agreementIdHex: string;
  taskId: string;
  providerAgentIdHex: string;
  trustedPublicKey: string;
  expectedKeyCommitmentHex: string;
  expectedKeyVersion: number;
}

export interface EvidenceVerificationResult {
  valid: boolean;
  algorithm: typeof SIGNATURE_ALGORITHM_ED25519;
  commitmentHash: string;
  verifiedAt: string;
  reasons: string[];
  cryptographicGuarantee: string;
}

/**
 * Deterministic canonical JSON serialization with recursively sorted object keys.
 */
export function canonicalizeJson(value: unknown): string {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error('Cannot canonicalize non-finite number');
    }
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalizeJson(v)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    const body = entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalizeJson(v)}`).join(',');
    return `{${body}}`;
  }
  throw new Error(`Unsupported canonicalization type: ${typeof value}`);
}

export function sha256Hex(input: string | Uint8Array): string {
  return createHash('sha256').update(input).digest('hex');
}

/**
 * Computes the 32-byte SHA-256 commitment for a Stellar Ed25519 public key,
 * binding AgentRegistry.key_commitment to the agent's real verification key.
 */
export function computeKeyCommitment(publicKey: string): string {
  const rawPub = Keypair.fromPublicKey(publicKey).rawPublicKey();
  return sha256Hex(rawPub);
}

function buildSignableBody(params: {
  schemaVersion: string;
  agreementIdHex: string;
  taskId: string;
  providerAgentIdHex: string;
  keyVersion: number;
  payload: StructuredResearchDataset;
}): string {
  return canonicalizeJson({
    schemaVersion: params.schemaVersion,
    agreementIdHex: params.agreementIdHex.toLowerCase(),
    taskId: params.taskId,
    providerAgentIdHex: params.providerAgentIdHex.toLowerCase(),
    keyVersion: params.keyVersion,
    payload: params.payload,
  });
}

export function createSignedEvidence(
  params: {
    agreementIdHex: string;
    taskId: string;
    providerAgentIdHex: string;
    keyVersion: number;
    payload: StructuredResearchDataset;
  },
  signerSecretKey: string
): SignedEvidenceEnvelope {
  const agreementIdHex = params.agreementIdHex.toLowerCase();
  const providerAgentIdHex = params.providerAgentIdHex.toLowerCase();

  const canonical = buildSignableBody({
    schemaVersion: EVIDENCE_SCHEMA_VERSION,
    agreementIdHex,
    taskId: params.taskId,
    providerAgentIdHex,
    keyVersion: params.keyVersion,
    payload: params.payload,
  });

  const commitmentHash = sha256Hex(canonical);
  const keypair = Keypair.fromSecret(signerSecretKey);
  const signature = keypair.sign(Buffer.from(commitmentHash, 'hex'));

  return {
    schemaVersion: EVIDENCE_SCHEMA_VERSION,
    algorithm: SIGNATURE_ALGORITHM_ED25519,
    agreementIdHex,
    taskId: params.taskId,
    providerAgentIdHex,
    keyVersion: params.keyVersion,
    payload: params.payload,
    canonicalPayloadHash: commitmentHash,
    signatureHex: Buffer.from(signature).toString('hex'),
  };
}

/**
 * Independently verifies a signed execution evidence envelope against
 * trusted registered agent state (never trusting a payload-supplied public key).
 */
export function verifySignedEvidence(
  envelope: SignedEvidenceEnvelope,
  expected: EvidenceVerificationExpectations
): EvidenceVerificationResult {
  const reasons: string[] = [];

  if (envelope.schemaVersion !== EVIDENCE_SCHEMA_VERSION) {
    reasons.push(`UNSUPPORTED_SCHEMA_VERSION:${envelope.schemaVersion}`);
  }
  if (envelope.algorithm !== SIGNATURE_ALGORITHM_ED25519) {
    reasons.push(`UNSUPPORTED_ALGORITHM:${envelope.algorithm}`);
  }
  if (envelope.agreementIdHex.toLowerCase() !== expected.agreementIdHex.toLowerCase()) {
    reasons.push('AGREEMENT_BINDING_MISMATCH');
  }
  if (envelope.taskId !== expected.taskId || envelope.payload.taskId !== expected.taskId) {
    reasons.push('TASK_BINDING_MISMATCH');
  }
  if (
    envelope.providerAgentIdHex.toLowerCase() !== expected.providerAgentIdHex.toLowerCase() ||
    envelope.payload.providerAgentIdHex.toLowerCase() !== expected.providerAgentIdHex.toLowerCase()
  ) {
    reasons.push('PROVIDER_IDENTITY_MISMATCH');
  }
  if (envelope.keyVersion !== expected.expectedKeyVersion) {
    reasons.push('KEY_VERSION_MISMATCH');
  }

  let derivedCommitment = '';
  try {
    derivedCommitment = computeKeyCommitment(expected.trustedPublicKey);
    if (derivedCommitment !== expected.expectedKeyCommitmentHex.toLowerCase()) {
      reasons.push('KEY_COMMITMENT_MISMATCH');
    }
  } catch {
    reasons.push('INVALID_TRUSTED_PUBLIC_KEY');
  }

  const canonical = buildSignableBody({
    schemaVersion: envelope.schemaVersion,
    agreementIdHex: envelope.agreementIdHex,
    taskId: envelope.taskId,
    providerAgentIdHex: envelope.providerAgentIdHex,
    keyVersion: envelope.keyVersion,
    payload: envelope.payload,
  });
  const recomputedHash = sha256Hex(canonical);
  if (recomputedHash !== envelope.canonicalPayloadHash.toLowerCase()) {
    reasons.push('PAYLOAD_HASH_TAMPERED');
  }

  if (reasons.length === 0) {
    try {
      const kp = Keypair.fromPublicKey(expected.trustedPublicKey);
      const sigBuf = Buffer.from(envelope.signatureHex, 'hex');
      const ok = kp.verify(Buffer.from(recomputedHash, 'hex'), sigBuf);
      if (!ok) {
        reasons.push('INVALID_ED25519_SIGNATURE');
      }
    } catch {
      reasons.push('SIGNATURE_VERIFICATION_ERROR');
    }
  }

  return {
    valid: reasons.length === 0,
    algorithm: SIGNATURE_ALGORITHM_ED25519,
    commitmentHash: recomputedHash,
    verifiedAt: new Date().toISOString(),
    reasons,
    cryptographicGuarantee:
      'Ed25519 signature proves the canonical payload was signed by the registered key and has not been altered since signing; it does not attest to external factual truth.',
  };
}
