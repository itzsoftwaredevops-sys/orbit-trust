import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { canonicalizeJson, sha256Hex, type SignedEvidenceEnvelope } from '@orbit-trust/crypto';

export interface StoredEvidenceRecord {
  storageUri: string;
  commitmentHash: string;
  envelopeSha256: string;
  storedAt: string;
}

export interface EvidenceStore {
  put(envelope: SignedEvidenceEnvelope): Promise<StoredEvidenceRecord>;
  get(commitmentHash: string): Promise<SignedEvidenceEnvelope | null>;
}

/**
 * Local filesystem evidence storage adapter (backed by ./data/evidence, gitignored).
 * Abstracted behind EvidenceStore for future S3/IPFS/object-storage migration.
 */
export class LocalEvidenceStore implements EvidenceStore {
  private readonly baseDir: string;

  constructor(baseDir = resolve(process.cwd(), 'data/evidence')) {
    this.baseDir = baseDir;
    mkdirSync(this.baseDir, { recursive: true });
  }

  private filePath(commitmentHash: string): string {
    if (!/^[0-9a-f]{64}$/i.test(commitmentHash)) {
      throw new Error(`Invalid evidence commitment hash: ${commitmentHash}`);
    }
    return resolve(this.baseDir, `${commitmentHash.toLowerCase()}.json`);
  }

  public async put(envelope: SignedEvidenceEnvelope): Promise<StoredEvidenceRecord> {
    const path = this.filePath(envelope.canonicalPayloadHash);
    const serialized = canonicalizeJson(envelope);
    writeFileSync(path, serialized + '\n', 'utf8');
    return {
      storageUri: `local://evidence/${envelope.canonicalPayloadHash.toLowerCase()}.json`,
      commitmentHash: envelope.canonicalPayloadHash.toLowerCase(),
      envelopeSha256: sha256Hex(serialized),
      storedAt: new Date().toISOString(),
    };
  }

  public async get(commitmentHash: string): Promise<SignedEvidenceEnvelope | null> {
    const path = this.filePath(commitmentHash);
    if (!existsSync(path)) {
      return null;
    }
    return JSON.parse(readFileSync(path, 'utf8')) as SignedEvidenceEnvelope;
  }
}
