import React from 'react';
import { formatXlm, getServerOrbitClient, safeQuery } from '@/lib/orbit';
import { ApiRecoveryNotice } from '@/components/ui/ApiRecoveryNotice';
import { LivePaymentWorkbench } from '@/components/workbenches/LivePaymentWorkbench';
import { Badge, Card, EmptyState, PageHeader, StellarExplorerLink } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export default async function PaymentsPage() {
  const orbit = getServerOrbitClient();
  const [receiptsRes, mppRes, demoRes] = await Promise.all([
    safeQuery(() => orbit.receipts.list({ limit: 50 }), []),
    safeQuery(() => orbit.payments.getMppCapabilities(), null),
    safeQuery(() => orbit.payments.getDemoEvidence(), null),
  ]);

  const demo = demoRes.data as {
    resource?: string;
    receipt?: {
      receiptId: string;
      amount: string;
      transactionHash: string;
      ledger: number;
      payerAddress: string;
      payeeAddress: string;
    };
    replayProtection?: { rejected: boolean; status: number; errorCode: string };
  } | null;

  const failedSections: string[] = [];
  if (demoRes.error) failedSections.push('x402 settlement evidence');
  if (receiptsRes.error) failedSections.push('payment receipts');
  if (mppRes.error) failedSections.push('MPP capabilities');

  return (
    <div>
      <PageHeader
        title="Agentic Payments — x402 V2 & MPP"
        subtitle="Inspect the x402 receipt and see how the server handles a repeated payment request."
        badge="x402 V2 · Historical Testnet"
        action={{ label: 'Inspect historical receipt', href: '#verified-x402' }}
      />

      {failedSections.length > 0 ? <ApiRecoveryNotice sections={failedSections} /> : null}

      <LivePaymentWorkbench />

      <div id="verified-x402" tabIndex={-1} className="grid scroll-mt-24 gap-6 outline-none lg:grid-cols-2">
        <Card
          title="Verified Historical Stellar Testnet x402 V2 Settlement (2026-12-16)"
          description="ResearchBot → DataAgent (0.5 XLM via Testnet XLM SAC). Historical links may be affected by future Testnet resets."
        >
          {demo?.receipt ? (
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Resource</dt>
                <dd className="font-mono text-slate-200">{demo.resource}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Receipt ID</dt>
                <dd className="font-mono text-sky-300">{demo.receipt.receiptId}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Amount</dt>
                <dd className="font-mono text-emerald-300">
                  {formatXlm(demo.receipt.amount)} ({demo.receipt.amount} stroops)
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Confirmed Ledger</dt>
                <dd className="font-mono text-slate-200">{demo.receipt.ledger}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Stellar Testnet Tx</dt>
                <dd>
                  <StellarExplorerLink type="tx" value={demo.receipt.transactionHash} />
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">Replay Protection</dt>
                <dd>
                  <Badge tone="success">
                    {demo.replayProtection?.rejected
                      ? `HTTP ${demo.replayProtection.status} (${demo.replayProtection.errorCode})`
                      : 'Unverified'}
                  </Badge>
                </dd>
              </div>
            </dl>
          ) : (
            <EmptyState
              title="Historical x402 evidence unavailable"
              description="Retry once the read-only ORBIT TRUST API responds."
            />
          )}
        </Card>

        <Card
          title="MPP Compatibility Adapter Status"
          description="Honest interoperability disclosure for Machine Payments Protocol."
        >
          {mppRes.data ? (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Stellar MPP Method Supported</span>
                <Badge tone="warning">{String(mppRes.data.stellarMethodSupported)}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Status</span>
                <span className="font-mono text-slate-200">{String(mppRes.data.status)}</span>
              </div>
              <p className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-slate-300">
                {String(mppRes.data.note)}
              </p>
            </div>
          ) : (
            <EmptyState
              title="MPP capabilities unavailable"
              description="Retry once the read-only ORBIT TRUST API responds."
            />
          )}
        </Card>
      </div>

      <Card
        title={`Persisted Immutable Payment Receipts (${receiptsRes.error ? '—' : receiptsRes.data.length})`}
        description="Every receipt is persisted only after independent Soroban RPC transaction confirmation (saved snapshot dated 2026-12-16)."
        className="mt-6"
      >
        {receiptsRes.error ? (
          <EmptyState
            title="Persisted payment receipts unavailable"
            description="Retry once the read-only ORBIT TRUST API responds."
          />
        ) : receiptsRes.data.length === 0 ? (
          <EmptyState
            title="No persisted payment receipts"
            description="No RPC-confirmed x402 receipts exist in this snapshot."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Receipt ID</th>
                  <th className="py-2 pr-3 font-medium">Protocol</th>
                  <th className="py-2 pr-3 font-medium">Amount (stroops)</th>
                  <th className="py-2 pr-3 font-medium">Ledger</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium">Stellar Expert</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {receiptsRes.data.map((r, i) => (
                  <tr key={String(r.receipt_id ?? i)}>
                    <td className="py-2.5 pr-3 font-mono text-sky-300">{String(r.receipt_id)}</td>
                    <td className="py-2.5 pr-3 uppercase text-slate-300">
                      {String(r.protocol)} v{String(r.protocol_version)}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-200">{String(r.amount)}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-400">
                      {String(r.ledger_sequence)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge tone="success">{String(r.settlement_status)}</Badge>
                    </td>
                    <td className="py-2.5">
                      <StellarExplorerLink type="tx" value={String(r.transaction_hash ?? '')} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
