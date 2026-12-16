import React from 'react';
import { Card, PageHeader } from '@/components/ui/Primitives';

export default function DevelopersPage() {
  return (
    <div>
      <PageHeader
        title="Developer Portal & TypeScript SDK"
        subtitle="Integrate autonomous AI agents with ORBIT TRUST using @orbit-trust/sdk across Node.js, Next.js, and browsers."
        badge="@orbit-trust/sdk@0.8.0-rc.1"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Quickstart — @orbit-trust/sdk" description="Typed, Testnet-enforced ESM SDK.">
          <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-sky-300">
{`import { OrbitTrust } from '@orbit-trust/sdk';

const orbit = new OrbitTrust({
  baseUrl: 'http://127.0.0.1:4000/api/v1',
  network: 'stellar:testnet',
});

const network = await orbit.network.getInfo();
const contracts = await orbit.network.getContracts();
const profile = await orbit.reputation.getAgent(agentIdHex);`}
          </pre>
        </Card>

        <Card title="Package Entry Points & Security Boundaries">
          <ul className="space-y-2 text-xs text-slate-300">
            <li>
              <code className="text-sky-300">@orbit-trust/sdk</code> — Universal ESM entry point
            </li>
            <li>
              <code className="text-sky-300">@orbit-trust/sdk/browser</code> — Zero Node-only
              imports; safe for client bundles
            </li>
            <li>
              <code className="text-sky-300">@orbit-trust/sdk/server</code> — Server helper
              <code className="ml-1 text-slate-200">createOrbitTrustFromEnv()</code>
            </li>
            <li>
              <code className="text-sky-300">@orbit-trust/sdk/types</code> — Strict public DTOs
            </li>
            <li className="pt-2 text-slate-400">
              Financial mutations never auto-retry; timeouts surface{' '}
              <code className="text-amber-300">SettlementUnknownError</code> so callers reconcile
              on-chain state before retrying.
            </li>
          </ul>
        </Card>
      </div>

      <Card
        title="Runnable Examples (examples/)"
        description="Execute all verified examples end-to-end with: node scripts/run-phase8-sdk-examples.mjs"
        className="mt-6"
      >
        <div className="grid gap-4 sm:grid-cols-3 text-xs">
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <div className="font-semibold text-slate-100">examples/basic-agent</div>
            <p className="mt-1 text-slate-400">
              Queries Stellar Testnet Protocol 30 status, 5 live contract IDs, agents, and indexer
              health.
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <div className="font-semibold text-slate-100">examples/paid-http-service</div>
            <p className="mt-1 text-slate-400">
              Inspects x402 V2 supported schemes, MPP adapter status, and persisted Testnet receipts.
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <div className="font-semibold text-slate-100">examples/reputation-verification</div>
            <p className="mt-1 text-slate-400">
              Fetches DataAgent&apos;s reputation-score-v1 profile and independently verifies a
              record via Soroban RPC.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
