import React from 'react';
import { getServerOrbitClient, safeQuery } from '@/lib/orbit';
import { ApiRecoveryNotice } from '@/components/ui/ApiRecoveryNotice';
import { EvidenceIntegrityLab } from '@/components/interactive/EvidenceIntegrityLab';
import { LiveProofWorkbench } from '@/components/workbenches/LiveProofWorkbench';
import { Badge, Card, EmptyState, PageHeader, StellarExplorerLink } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export default async function ProofsPage() {
  const orbit = getServerOrbitClient();
  const [capRes, evRes] = await Promise.all([
    safeQuery(() => orbit.proofs.getCapabilities(), null),
    safeQuery(() => orbit.proofs.getProofVerifierEvidence(), null),
  ]);

  const evidence = evRes.data as {
    contractId?: string;
    wasmSha256?: string;
    onChainVerifications?: {
      ed25519?: { txHash: string; ledger: number };
      mlDsa44?: { txHash: string; ledger: number };
      groth16Bn254?: { txHash: string; ledger: number };
    };
  } | null;

  const algorithms = Array.isArray(capRes.data?.algorithms)
    ? (capRes.data.algorithms as Array<Record<string, unknown>>)
    : [];

  const failedSections: string[] = [];
  if (evRes.error) failedSections.push('ProofVerifier evidence');
  if (capRes.error) failedSections.push('cryptographic capabilities');

  return (
    <div>
      <PageHeader
        title="Cryptographic Proof Explorer"
        subtitle="Check a signature, inspect a proof or change one byte to see why verification fails."
        badge="ProofVerifier · Historical On-Chain"
        action={{ label: 'Review proof records', href: '#verified-proofs' }}
      />

      {failedSections.length > 0 ? <ApiRecoveryNotice sections={failedSections} /> : null}

      <LiveProofWorkbench />

      <div className="mb-6 rounded-xl border border-slate-800 bg-surface px-4 py-3 text-xs text-slate-300">
        <strong className="text-slate-100">Cryptographic Scope Disclosure:</strong> Signature and
        zero-knowledge proof verification proves the exact mathematical or key-possession property
        tested; it does not independently prove real-world factual truth of off-chain statements.
        Historical Testnet transaction links (2026-12-16) may be affected by future SDF Testnet resets.
      </div>

      <div id="verified-proofs" tabIndex={-1} className="grid scroll-mt-24 gap-6 outline-none lg:grid-cols-2">
        <Card
          title="Verified Historical On-Chain ProofVerifier Records (2026-12-16)"
          description="Executed directly via Soroban Protocol 30 cryptographic host functions."
        >
          {evidence?.contractId ? (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">ProofVerifier Contract</span>
                <StellarExplorerLink type="contract" value={evidence.contractId} />
              </div>
              {evidence.onChainVerifications?.ed25519 ? (
                <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2">
                  <div>
                    <div className="font-medium text-slate-200">Ed25519 Signature</div>
                    <div className="text-slate-400">
                      Ledger {evidence.onChainVerifications.ed25519.ledger}
                    </div>
                  </div>
                  <StellarExplorerLink
                    type="tx"
                    value={evidence.onChainVerifications.ed25519.txHash}
                  />
                </div>
              ) : null}
              {evidence.onChainVerifications?.mlDsa44 ? (
                <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2">
                  <div>
                    <div className="font-medium text-slate-200">ML-DSA-44 (NIST FIPS 204)</div>
                    <div className="text-slate-400">
                      Ledger {evidence.onChainVerifications.mlDsa44.ledger}
                    </div>
                  </div>
                  <StellarExplorerLink
                    type="tx"
                    value={evidence.onChainVerifications.mlDsa44.txHash}
                  />
                </div>
              ) : null}
              {evidence.onChainVerifications?.groth16Bn254 ? (
                <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2">
                  <div>
                    <div className="font-medium text-slate-200">Groth16 BN254 Spending-Limit ZK</div>
                    <div className="text-slate-400">
                      Ledger {evidence.onChainVerifications.groth16Bn254.ledger}
                    </div>
                  </div>
                  <StellarExplorerLink
                    type="tx"
                    value={evidence.onChainVerifications.groth16Bn254.txHash}
                  />
                </div>
              ) : null}
            </div>
          ) : (
            <EmptyState
              title="ProofVerifier evidence unavailable"
              description="Retry once the read-only ORBIT TRUST API responds."
            />
          )}
        </Card>

        <Card title="Supported Cryptographic Primitives">
          {capRes.error || algorithms.length === 0 ? (
            <EmptyState
              title="Cryptographic capabilities unavailable"
              description="Retry once the read-only ORBIT TRUST API responds."
            />
          ) : (
            <div className="space-y-2.5">
              {algorithms.map((alg, i) => (
                <div
                  key={String(alg.id ?? i)}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-medium text-slate-100">{String(alg.id)}</div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {String(alg.hostFunction ?? '')}
                    </div>
                  </div>
                  <Badge tone="success">{String(alg.status ?? 'AVAILABLE')}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <EvidenceIntegrityLab />
    </div>
  );
}
