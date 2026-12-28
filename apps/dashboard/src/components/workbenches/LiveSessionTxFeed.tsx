'use client';

import React from 'react';
import { Activity } from 'lucide-react';
import { useWallet } from '@/components/wallet/WalletContext';
import { Badge, StellarExplorerLink } from '@/components/ui/Primitives';

export function LiveSessionTxFeed() {
  const { sessionTxs } = useWallet();

  if (sessionTxs.length === 0) return null;

  return (
    <section className="mb-6 min-w-0 max-w-full rounded-xl border border-emerald-800/70 bg-emerald-950/20 p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-100">
            Your Live Confirmed Stellar Testnet Transactions ({sessionTxs.length})
          </h2>
        </div>
        <Badge tone="success">Executed This Session</Badge>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-emerald-900/60 text-slate-400">
              <th className="py-2 pr-3 font-medium">Action</th>
              <th className="py-2 pr-3 font-medium">Method</th>
              <th className="py-2 pr-3 font-medium">Status</th>
              <th className="py-2 pr-3 font-medium">Ledger</th>
              <th className="py-2 font-medium">Stellar Expert</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {sessionTxs.map((tx) => (
              <tr key={tx.id}>
                <td className="py-2 pr-3 font-medium text-slate-100">{tx.label}</td>
                <td className="py-2 pr-3 font-mono text-sky-300">{tx.method}</td>
                <td className="py-2 pr-3">
                  <Badge tone={tx.status === 'SUCCESS' ? 'success' : 'warning'}>{tx.status}</Badge>
                </td>
                <td className="py-2 pr-3 font-mono text-slate-300">{tx.ledger ?? '—'}</td>
                <td className="py-2">
                  <StellarExplorerLink type="tx" value={tx.hash} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
