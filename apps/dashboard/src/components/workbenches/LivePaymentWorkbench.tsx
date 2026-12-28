'use client';

import React, { useState } from 'react';
import { CheckCircle2, CreditCard, Loader2 } from 'lucide-react';
import { useWallet } from '@/components/wallet/WalletContext';
import { Badge, StellarExplorerLink } from '@/components/ui/Primitives';

const DEFAULT_PAYEE = 'GCSF26HUKYEZQDJIQPLUTONXUOGCU2QXCTD3VBQPQLIPTAJOJDXLUHG3';

export function LivePaymentWorkbench() {
  const { publicKey, connecting, createBrowserTestnetWallet, executeAction } = useWallet();
  const [payee, setPayee] = useState(DEFAULT_PAYEE);
  const [amountXlm, setAmountXlm] = useState('0.5');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ hash: string; ledger: number | null; amountXlm: string } | null>(null);

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setSubmitting(true);
    try {
      const from = publicKey ?? (await createBrowserTestnetWallet());
      const amountStroops = BigInt(Math.round(Number(amountXlm) * 1e7)).toString();
      const receipt = await executeAction({
        action: 'transfer_xlm',
        role: 'buyer',
        label: `XLM SAC Transfer (${amountXlm} XLM)`,
        args: { from, to: payee.trim(), amountStroops },
      });
      setResult({ hash: receipt.hash, ledger: receipt.ledger, amountXlm });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mb-6 min-w-0 max-w-full rounded-xl border border-emerald-800/70 bg-gradient-to-br from-[#0a1c22] to-[#0a1220] p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <CreditCard className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-100">
              Send a Live Testnet XLM Payment (SAC)
            </h2>
            <Badge tone="success">Real On-Chain Settlement · XLM SAC</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Executes a direct Soroban <code className="font-mono text-emerald-300">transfer</code> on
            the Stellar Testnet native XLM Asset Contract (default recipient: DataAgent).
          </p>
        </div>
      </div>

      <form onSubmit={handlePay} className="grid gap-3 md:grid-cols-4">
        <label className="block text-xs md:col-span-2">
          <span className="text-slate-400">Payee Stellar Address (G...)</span>
          <input
            type="text"
            required
            value={payee}
            onChange={(e) => setPayee(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-sky-300"
          />
        </label>

        <label className="block text-xs">
          <span className="text-slate-400">Amount (XLM)</span>
          <input
            type="number"
            step="0.1"
            min="0.1"
            max="100"
            required
            value={amountXlm}
            onChange={(e) => setAmountXlm(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-emerald-300"
          />
        </label>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={submitting || connecting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
          >
            {submitting || connecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
            {submitting ? 'Settling…' : `Pay ${amountXlm} XLM`}
          </button>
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
              Settled {result.amountXlm} XLM on Stellar Testnet · Ledger {result.ledger ?? 'pending'}
            </span>
          </div>
          <StellarExplorerLink type="tx" value={result.hash} />
        </div>
      ) : null}
    </section>
  );
}
