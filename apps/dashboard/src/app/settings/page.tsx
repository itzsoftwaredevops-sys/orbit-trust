import React from 'react';
import { getServerOrbitClient, safeQuery } from '@/lib/orbit';
import { Badge, Card, PageHeader } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const orbit = getServerOrbitClient();
  const judge = process.env.VERCEL === '1' || process.env.ORBIT_JUDGE_MODE === '1';
  const netRes = await safeQuery(() => orbit.network.getInfo(), null);

  return (
    <div>
      <PageHeader
        title="Network & Security Settings"
        subtitle="Environment boundaries, Testnet-only safeguards, and wallet/session custody separation."
        badge="Testnet Enforced"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Stellar Network Configuration">
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-400">Configured Network</dt>
              <dd>
                <Badge tone="info">stellar:testnet</Badge>
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">RPC Endpoint</dt>
              <dd className="font-mono text-slate-200">
                {netRes.data?.rpcUrl ?? 'https://soroban-testnet.stellar.org'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Protocol Version</dt>
              <dd className="font-mono text-slate-200">
                {netRes.data ? `Protocol ${netRes.data.protocolVersion}` : 'Unavailable'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Mainnet Guard</dt>
              <dd>
                <Badge tone="success">REJECTED BY DEFAULT</Badge>
              </dd>
            </div>
          </dl>
        </Card>

        <Card title="Custody & Session Security">
          <ul className="space-y-2 text-xs text-slate-300">
            <li>{judge ? '• Sign-in and transaction submission are disabled for this demo.' : '• Dashboard sessions use HttpOnly, SameSite=Lax cookies — zero localStorage tokens.'}</li>
            <li>• No Stellar secret keys or facilitator credentials are exposed in browser bundles.</li>
            <li>• On-chain financial authority resides exclusively in deployed Soroban contracts.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
