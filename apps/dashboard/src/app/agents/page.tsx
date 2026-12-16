import React from 'react';
import { getServerOrbitClient, safeQuery } from '@/lib/orbit';
import { Badge, Card, EmptyState, PageHeader } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export default async function AgentsPage() {
  const orbit = getServerOrbitClient();
  const [agentsRes, contractsRes] = await Promise.all([
    safeQuery(() => orbit.agents.list({ limit: 50 }), []),
    safeQuery(() => orbit.network.getContracts(), null),
  ]);

  return (
    <div>
      <PageHeader
        title="Autonomous Agents"
        subtitle="Registered agent identities, owner addresses, key commitments, and lifecycle states backed by AgentRegistry."
        badge={contractsRes.data ? `AgentRegistry · ${contractsRes.data.contracts.agentRegistry.slice(0, 10)}...` : 'Testnet'}
      />

      <Card
        title={`Registered Agents (${agentsRes.data.length})`}
        description="On-chain ownership and key rotation are enforced by the AgentRegistry Soroban contract."
      >
        {agentsRes.data.length === 0 ? (
          <EmptyState
            title="No agents indexed yet"
            description="Register an agent via POST /api/v1/agents or run the Phase 4 autonomous agent demo."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Agent ID (Hex)</th>
                  <th className="py-2 pr-3 font-medium">Owner Public Key</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 pr-3 font-medium">Chain Sync</th>
                  <th className="py-2 font-medium">Metadata URI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {agentsRes.data.map((a, idx) => (
                  <tr key={String(a.id ?? idx)}>
                    <td className="py-2.5 pr-3 font-mono text-sky-300">
                      {String(a.agent_id_hex ?? '').slice(0, 16)}...
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-300">
                      {String(a.owner_public_key ?? '').slice(0, 14)}...
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge tone={a.status === 'ACTIVE' ? 'success' : 'warning'}>
                        {String(a.status ?? 'UNKNOWN')}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge tone={a.chain_status === 'CONFIRMED' ? 'info' : 'neutral'}>
                        {String(a.chain_status ?? 'PENDING')}
                      </Badge>
                    </td>
                    <td className="py-2.5 font-mono text-slate-400">
                      {String(a.metadata_uri ?? '—')}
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
