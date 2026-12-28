import React from 'react';
import { getServerOrbitClient, isJudgeMode, safeQuery } from '@/lib/orbit';
import { ApiRecoveryNotice } from '@/components/ui/ApiRecoveryNotice';
import { SecurityBoundaryProbe } from '@/components/interactive/SecurityBoundaryProbe';
import { Badge, Card, PageHeader } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const orbit = getServerOrbitClient();
  const judge = isJudgeMode();
  const netRes = await safeQuery(() => orbit.network.getInfo(), null);

  return (
    <div>
      <PageHeader
        title="Network & Security Settings"
        subtitle="Separation between live Stellar Testnet RPC health, historical evidence boundaries, and custody/session safeguards."
        badge="Testnet Enforced"
      />

      {netRes.error ? <ApiRecoveryNotice sections={['live Stellar Testnet RPC status']} /> : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Current Live Stellar Testnet RPC Health"
          description="Queried live via Soroban RPC on page load."
        >
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Configured Network</dt>
              <dd>
                <Badge tone="info">stellar:testnet</Badge>
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">RPC Endpoint</dt>
              <dd className="font-mono text-slate-200">
                {netRes.data?.rpcUrl ?? 'https://soroban-testnet.stellar.org'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Live Status</dt>
              <dd>
                <Badge tone={netRes.data ? 'success' : 'warning'}>
                  {netRes.data ? String(netRes.data.status) : 'Unavailable'}
                </Badge>
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Protocol Version</dt>
              <dd className="font-mono text-slate-200">
                {netRes.data ? `Protocol ${netRes.data.protocolVersion}` : 'Unavailable'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Latest Ledger</dt>
              <dd className="font-mono text-slate-200">
                {netRes.data ? String(netRes.data.latestLedger) : 'Unavailable'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Mainnet Guard</dt>
              <dd>
                <Badge tone="success">REJECTED BY DEFAULT</Badge>
              </dd>
            </div>
          </dl>
        </Card>

        <Card
          title={judge ? 'Read-Only Demo & Evidence Boundaries' : 'Custody & Session Security'}
          description="Authoritative security and data-provenance guarantees."
        >
          <ul className="space-y-2 text-xs text-slate-300">
            <li>
              {judge
                ? '• Sign-in, mutations, paid x402 execution, and Swagger docs are disabled in judge mode.'
                : '• Dashboard sessions use HttpOnly, SameSite=Lax cookies — zero localStorage tokens.'}
            </li>
            <li>• No Stellar secret keys or facilitator credentials are exposed in browser bundles or judge APIs.</li>
            <li>• On-chain financial authority resides exclusively in deployed Soroban contracts.</li>
            <li>• Historical Testnet evidence and the saved snapshot are dated 2026-12-16; future SDF Testnet resets may remove historical explorer links.</li>
          </ul>
        </Card>
      </div>

      {judge ? <SecurityBoundaryProbe /> : null}
    </div>
  );
}
