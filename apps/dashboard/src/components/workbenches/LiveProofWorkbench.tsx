'use client';

import React, { useState } from 'react';
import { CheckCircle2, FileCheck2, Loader2 } from 'lucide-react';
import { randomHex32, useWallet } from '@/components/wallet/WalletContext';
import { Badge, StellarExplorerLink } from '@/components/ui/Primitives';

export function LiveProofWorkbench() {
  const {
    publicKey,
    connecting,
    onChainCounts,
    createBrowserTestnetWallet,
    signBytesEd25519,
    executeAction,
  } = useWallet();

  const [message, setMessage] = useState('ORBIT TRUST Protocol 30 live judge attestation');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ hash: string; ledger: number | null; proofIdHex: string } | null>(null);

  async function handleVerifyOnChain(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setSubmitting(true);
    try {
      if (!publicKey) {
        await createBrowserTestnetWallet();
      }
      const signed = await signBytesEd25519(message, 'buyer');
      const proofIdHex = randomHex32();
      const agentIdHex = randomHex32();
      const agreementIdHex = randomHex32();

      const receipt = await executeAction({
        action: 'verify_ed25519',
        role: 'buyer',
        label: 'ProofVerifier.verify_ed25519',
        args: {
          proofIdHex,
          agentIdHex,
          agreementIdHex,
          publicKeyHex: signed.publicKeyHex,
          message,
          signatureHex: signed.signatureHex,
        },
      });
      setResult({ hash: receipt.hash, ledger: receipt.ledger, proofIdHex });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'On-chain proof verification failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mb-6 min-w-0 max-w-full rounded-xl border border-sky-800/70 bg-gradient-to-br from-[#0c162b] to-[#0a1220] p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <FileCheck2 className="h-4 w-4 text-sky-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-100">
              Sign &amp; Verify an Ed25519 Proof Live On-Chain
            </h2>
            <Badge tone="success">Real Soroban Host Crypto · ProofVerifier</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Signs your message inside your browser with WebCrypto Ed25519 and verifies it natively
            inside <code className="font-mono text-sky-300">ProofVerifier</code> via Soroban&apos;s{' '}
            <code className="font-mono">env.crypto().ed25519_verify</code> host function.
          </p>
        </div>
        <Badge tone="info">
          Live On-Chain Proofs: {onChainCounts.verificationCount ?? '—'}
        </Badge>
      </div>

      <form onSubmit={handleVerifyOnChain} className="space-y-3">
        <label data-tour="proof-message" className="block text-xs">
          <span className="text-slate-400">Attestation Message (1–1024 bytes)</span>
          <input
            type="text"
            required
            maxLength={512}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-sky-200"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            data-tour="proof-verify-btn"
            disabled={submitting || connecting}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60"
          >
            {submitting || connecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
            {submitting ? 'Verifying On-Chain…' : 'Sign & Verify On-Chain (ProofVerifier)'}
          </button>
          <span className="text-[11px] text-slate-400">
            Contract: CCPZY7LE…GTB2VV (replay-protected proof_id)
          </span>
        </div>
      </form>

      {error ? (
        <div role="alert" className="mt-3 rounded-lg border border-rose-800/80 bg-rose-950/40 px-3.5 py-2 text-xs text-rose-200">
          {error}
        </div>
      ) : null}

      {result ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-800/70 bg-emerald-950/35 px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Verified on-chain! Proof ID{' '}
              <code className="font-mono text-emerald-100">{result.proofIdHex.slice(0, 12)}…</code> ·
              Ledger {result.ledger ?? 'pending'}
            </span>
          </div>
          <StellarExplorerLink type="tx" value={result.hash} />
        </div>
      ) : null}
    </section>
  );
}
