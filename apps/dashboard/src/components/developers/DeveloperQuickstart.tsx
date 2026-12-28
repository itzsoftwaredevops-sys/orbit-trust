'use client';

import React, { useState } from 'react';
import { Check, Copy, ExternalLink, ShieldCheck, Terminal } from 'lucide-react';
import { Badge } from '@/components/ui/Primitives';

const PUBLIC_API_V1 = 'https://api.orbit-trust.xyz/api/v1';
const LOCAL_API_V1 = 'http://127.0.0.1:4000/api/v1';

const PUBLIC_SDK_SNIPPET = `import { OrbitTrust } from '@orbit-trust/sdk';

const orbit = new OrbitTrust({
  baseUrl: '${PUBLIC_API_V1}',
  network: 'stellar:testnet',
});

async function main() {
  const network = await orbit.network.getInfo();
  const contracts = await orbit.network.getContracts();

  console.log('Stellar Testnet network', network);
  console.log('ORBIT TRUST contracts', contracts);
}

main().catch((error) => {
  console.error('Unable to query ORBIT TRUST', error);
  process.exitCode = 1;
});`;

const LOCAL_SDK_SNIPPET = `import { OrbitTrust } from '@orbit-trust/sdk';

const orbit = new OrbitTrust({
  baseUrl: '${LOCAL_API_V1}',
  network: 'stellar:testnet',
});

async function main() {
  const network = await orbit.network.getInfo();
  const contracts = await orbit.network.getContracts();
  const indexer = await orbit.network.getIndexerStatus();

  console.log('Local API network', network);
  console.log('Deployed contracts', contracts);
  console.log('Indexer status', indexer);
}

main().catch((error) => {
  console.error('Unable to query local API', error);
  process.exitCode = 1;
});`;

const CURL_SNIPPET = `# Verify API & read-only Neon database readiness
curl -sS https://api.orbit-trust.xyz/ready

# Verify API health, Stellar Testnet RPC info, and 5 Soroban contract IDs
curl -sS ${PUBLIC_API_V1}/health
curl -sS ${PUBLIC_API_V1}/network
curl -sS ${PUBLIC_API_V1}/contracts`;

const FETCH_SNIPPET = `// Zero-install native fetch (Node.js 20+)
const [healthRes, networkRes, contractsRes] = await Promise.all([
  fetch('${PUBLIC_API_V1}/health'),
  fetch('${PUBLIC_API_V1}/network'),
  fetch('${PUBLIC_API_V1}/contracts'),
]);

console.log('health', await healthRes.json());
console.log('network', await networkRes.json());
console.log('contracts', await contractsRes.json());`;

const WORKSPACE_INSTALL_SNIPPET = `# @orbit-trust/sdk@0.8.0-rc.1 is not yet published on public npm.
# Build it directly from the monorepo workspace:
git clone https://github.com/itzsoftwaredevops-sys/orbit-trust.git
cd orbit-trust
npm ci
npm run build --workspace=@orbit-trust/shared
npm run build --workspace=@orbit-trust/api-client
npm run build --workspace=@orbit-trust/sdk`;

function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'error'>('idle');

  async function handleCopy() {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(text);
      setState('copied');
      window.setTimeout(() => setState('idle'), 2000);
    } catch {
      setState('error');
      window.setTimeout(() => setState('idle'), 2500);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={label}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-sky-500 hover:text-white"
    >
      {state === 'copied' ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          Copied
        </>
      ) : state === 'error' ? (
        <span className="text-amber-300">Copy unavailable</span>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy Code
        </>
      )}
    </button>
  );
}

function CodeBlock({
  code,
  copyLabel,
  title,
}: {
  code: string;
  copyLabel: string;
  title: string;
}) {
  return (
    <div className="min-w-0 max-w-full overflow-hidden rounded-lg border border-slate-800 bg-slate-950">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/70 px-3 py-2">
        <span className="truncate font-mono text-[11px] text-slate-400">{title}</span>
        <CopyButton text={code} label={copyLabel} />
      </div>
      <pre className="orbit-scroll max-w-full overflow-x-auto p-4 font-mono text-xs leading-relaxed text-sky-300">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function DeveloperQuickstart() {
  const [envTab, setEnvTab] = useState<'public' | 'local'>('public');
  const [httpTab, setHttpTab] = useState<'curl' | 'fetch'>('curl');

  return (
    <div className="space-y-6">
      {/* Primary SDK Quickstart */}
      <section className="min-w-0 max-w-full rounded-xl border border-slate-800 bg-[#0d1424] p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-100">
              Quickstart — @orbit-trust/sdk
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Typed, Stellar Testnet-enforced ESM SDK using verified, read-only public endpoints.
            </p>
          </div>
          <div
            role="tablist"
            aria-label="SDK environment"
            className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-1 text-xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={envTab === 'public'}
              onClick={() => setEnvTab('public')}
              className={`rounded-md px-3 py-1 font-medium transition-colors ${
                envTab === 'public'
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Public Testnet API
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={envTab === 'local'}
              onClick={() => setEnvTab('local')}
              className={`rounded-md px-3 py-1 font-medium transition-colors ${
                envTab === 'local'
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Local Development
            </button>
          </div>
        </div>

        {envTab === 'public' ? (
          <div className="space-y-3">
            <CodeBlock
              title="quickstart-public.mjs — https://api.orbit-trust.xyz/api/v1"
              copyLabel="Copy public Testnet SDK quickstart"
              code={PUBLIC_SDK_SNIPPET}
            />
            <p className="text-[11px] leading-relaxed text-slate-400">
              Public endpoints require no API key or wallet. The hosted judge API is strictly{' '}
              <strong className="text-slate-200">read-only</strong>; authentication, paid, and
              mutating routes intentionally return <code className="text-amber-300">404 JUDGE_READ_ONLY</code>.
              Render Free may take ~60s to wake after inactivity.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <CodeBlock
              title="quickstart-local.mjs — http://127.0.0.1:4000/api/v1"
              copyLabel="Copy local development SDK quickstart"
              code={LOCAL_SDK_SNIPPET}
            />
            <p className="text-[11px] leading-relaxed text-slate-400">
              For local development only. Requires running PostgreSQL and the local Fastify API
              on port <code className="text-slate-200">4000</code>.
            </p>
          </div>
        )}
      </section>

      {/* Zero-Install HTTP Examples + Workspace Installation */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="min-w-0 max-w-full rounded-xl border border-slate-800 bg-[#0d1424] p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-100">
                <Terminal className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                Zero-Install Public API Examples
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Works immediately with no SDK installation or credentials.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-1 text-xs">
              <button
                type="button"
                onClick={() => setHttpTab('curl')}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  httpTab === 'curl' ? 'bg-emerald-500/20 text-emerald-200' : 'text-slate-400'
                }`}
              >
                curl
              </button>
              <button
                type="button"
                onClick={() => setHttpTab('fetch')}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  httpTab === 'fetch' ? 'bg-emerald-500/20 text-emerald-200' : 'text-slate-400'
                }`}
              >
                fetch
              </button>
            </div>
          </div>

          <CodeBlock
            title={httpTab === 'curl' ? 'Public Testnet curl checks' : 'Node.js 20+ native fetch'}
            copyLabel={httpTab === 'curl' ? 'Copy curl example' : 'Copy fetch example'}
            code={httpTab === 'curl' ? CURL_SNIPPET : FETCH_SNIPPET}
          />

          <div className="mt-3 flex flex-wrap gap-3 text-[11px]">
            <a
              href="https://api.orbit-trust.xyz/ready"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300"
            >
              /ready <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <a
              href={`${PUBLIC_API_V1}/health`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300"
            >
              /api/v1/health <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <a
              href={`${PUBLIC_API_V1}/network`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300"
            >
              /api/v1/network <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <a
              href={`${PUBLIC_API_V1}/contracts`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300"
            >
              /api/v1/contracts <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Browser CORS is intentionally restricted to <code className="text-slate-300">https://orbit-trust.xyz</code>.
            Run cross-origin checks from Node.js or curl, or via your own backend.
          </p>
        </section>

        <section className="min-w-0 max-w-full rounded-xl border border-slate-800 bg-[#0d1424] p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-100">
              SDK Installation &amp; Availability
            </h2>
            <Badge tone="warning">Workspace Package · Not on npm</Badge>
          </div>
          <p className="mb-3 text-xs leading-relaxed text-slate-300">
            <code className="text-sky-300">@orbit-trust/sdk@0.8.0-rc.1</code> is verified inside the
            monorepo workspace and is <strong className="text-white">not yet published</strong> to
            the public npm registry. Build it directly from source:
          </p>
          <CodeBlock
            title="Monorepo workspace setup"
            copyLabel="Copy workspace setup commands"
            code={WORKSPACE_INSTALL_SNIPPET}
          />
          <div className="mt-3 rounded-lg border border-sky-900/60 bg-sky-950/25 p-3 text-[11px] leading-relaxed text-slate-300">
            <div className="flex items-center gap-1.5 font-semibold text-sky-200">
              <ShieldCheck className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              Read-Only Queries vs. Wallet-Authorized Execution
            </div>
            <p className="mt-1 text-slate-400">
              Public HTTP API calls only read indexed snapshots and live RPC telemetry. State-changing
              operations (agent registration, spending policies, escrow funding/release, proofs, and
              SDEX swaps) always require explicit user signing via Freighter or a client-side
              Testnet Demo Wallet. Private keys never touch the server.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
