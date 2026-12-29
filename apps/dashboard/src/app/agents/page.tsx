import React from 'react';
import { getServerOrbitClient, isJudgeMode, safeQuery } from '@/lib/orbit';
import { ApiRecoveryNotice } from '@/components/ui/ApiRecoveryNotice';
import { LiveAgentWorkbench } from '@/components/workbenches/LiveAgentWorkbench';
import { Badge, Card, EmptyState, PageHeader, StellarExplorerLink } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

type VerifiedAgent = {
  name?: string;
  role?: string;
  agentIdHex?: string;
  ownerPublicKey?: string;
  keyVersion?: number;
  registrationTxHash?: string;
  registrationLedger?: number;
};

export default async function AgentsPage() {
  const judge = isJudgeMode();
  const orbit = getServerOrbitClient();
  const [agentsRes, contractsRes, phase4Res] = await Promise.all([
    safeQuery(() => orbit.agents.list({ limit: 50 }), []),
    safeQuery(() => orbit.network.getContracts(), null),
    safeQuery(() => orbit.agentRuntime.getDemoEvidence(), null),
  ]);

  const phase4 = phase4Res.data as { buyer?: VerifiedAgent; provider?: VerifiedAgent } | null;
  const verifiedAgents = [phase4?.buyer, phase4?.provider].filter(Boolean) as VerifiedAgent[];

  const failedSections: string[] = [];
  if (phase4Res.error) failedSections.push('verified on-chain agent evidence');
  if (agentsRes.error) failedSections.push('historical API agent records');

  return (
    <div>
      <PageHeader
        title="Autonomous Agents"
        subtitle="Register an agent or look up the owner and registration of ResearchBot and DataAgent."
        badge={
          contractsRes.data
            ? `AgentRegistry · ${contractsRes.data.contracts.agentRegistry.slice(0, 10)}...`
            : 'Stellar Testnet'
        }
        action={{ label: 'View example', href: '#verified-agents' }}
      />

      {failedSections.length > 0 ? <ApiRecoveryNotice sections={failedSections} /> : null}

      <LiveAgentWorkbench />

      <div id="verified-agents" tabIndex={-1} className="scroll-mt-24 outline-none">
      <Card
        title={`Registered agents · Historical Testnet (${verifiedAgents.length})`}
        description="Recorded by AgentRegistry during the escrow demonstration (2026-12-16). Historical links may be affected by future Testnet resets."
      >
        {verifiedAgents.length === 0 ? (
          <EmptyState
            title="Verified agent evidence unavailable"
            description="Retry once the read-only ORBIT TRUST API responds."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">Agent</th>
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">Role</th>
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">Agent ID (Hex)</th>
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">Owner</th>
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">Status</th>
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">Ledger</th>
                  <th className="whitespace-nowrap py-2 font-medium">Registration Tx</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {verifiedAgents.map((a) => (
                  <tr key={String(a.agentIdHex)}>
                    <td className="whitespace-nowrap py-2.5 pr-3 font-semibold text-slate-100">{a.name}</td>
                    <td className="whitespace-nowrap py-2.5 pr-3">
                      <Badge tone="indigo">{a.role}</Badge>
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 font-mono text-sky-300">
                      {String(a.agentIdHex ?? '').slice(0, 14)}...
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 font-mono text-slate-300">
                      {String(a.ownerPublicKey ?? '').slice(0, 12)}...
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3">
                      <Badge tone="success">Verified On-Chain (Historical)</Badge>
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 font-mono tabular-nums text-slate-400">
                      {a.registrationLedger ?? '—'}
                    </td>
                    <td className="whitespace-nowrap py-2.5">
                      <StellarExplorerLink type="tx" value={String(a.registrationTxHash ?? '')} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      </div>

      <details className="snapshot">
        <summary>Development snapshot · agent registrations</summary>
        <Card
          title={`Historical API Development Agent Records (${agentsRes.error ? '—' : agentsRes.data.length})`}
          description="Saved snapshot of earlier API development registrations. Pending records have NOT been confirmed on-chain and are distinct from ResearchBot/DataAgent above."
          className="mt-6"
        >
          {agentsRes.error ? (
            <EmptyState
              title="Snapshot agent records unavailable"
              description="Retry once the read-only ORBIT TRUST API responds."
            />
          ) : agentsRes.data.length === 0 ? (
            <EmptyState
              title="No snapshot API agent records"
              description="No development agent records exist in this snapshot."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3 font-medium">Agent ID (Hex)</th>
                    <th className="py-2 pr-3 font-medium">Owner Public Key</th>
                    <th className="py-2 pr-3 font-medium">API Status</th>
                    <th className="py-2 pr-3 font-medium">Chain Sync</th>
                    {!judge ? <th className="py-2 font-medium">Metadata URI</th> : null}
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
                        <Badge tone="neutral">{String(a.status ?? 'UNKNOWN')}</Badge>
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={a.chain_status === 'CONFIRMED' ? 'success' : 'warning'}>
                          {a.chain_status === 'CONFIRMED' ? 'CONFIRMED' : 'PENDING (NOT ON-CHAIN)'}
                        </Badge>
                      </td>
                      {!judge ? (
                        <td className="py-2.5 font-mono text-slate-400">
                          {String(a.metadata_uri ?? '—')}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </details>
    </div>
  );
}
