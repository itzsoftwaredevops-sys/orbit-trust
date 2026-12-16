#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runAutonomousEscrowWorkflow } from '@orbit-trust/agent-runtime';
import {
  StellarEventIndexer,
  loadContractTargetsFromManifest,
} from '@orbit-trust/event-indexer';

function getIdentitySecret(name: string): string {
  return execFileSync('stellar', ['keys', 'secret', name], { encoding: 'utf8' }).trim();
}

function getIdentityPublic(name: string): string {
  return execFileSync('stellar', ['keys', 'address', name], { encoding: 'utf8' }).trim();
}

async function main() {
  const repoRoot = process.cwd();
  const manifestPath = resolve(repoRoot, 'deployments/testnet/deployment-manifest.json');
  const evidenceOutPath = resolve(repoRoot, 'deployments/testnet/phase4-demo-evidence.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
    contracts: {
      agentRegistry: { contractId: string };
      policyManager: { contractId: string };
      trustEscrow: { contractId: string };
    };
  };

  console.log('🚀 Starting ORBIT TRUST Phase 4 Autonomous Demo: ResearchBot <-> DataAgent on Stellar Testnet...');
  const result = await runAutonomousEscrowWorkflow({
    contracts: {
      agentRegistry: manifest.contracts.agentRegistry.contractId,
      policyManager: manifest.contracts.policyManager.contractId,
      trustEscrow: manifest.contracts.trustEscrow.contractId,
    },
    buyerSecretKey: getIdentitySecret('orbit-buyer'),
    providerSecretKey: getIdentitySecret('orbit-provider'),
    arbitratorPublicKey: getIdentityPublic('orbit-arbitrator'),
  });

  // Sync newly emitted Testnet events into PostgreSQL if DATABASE_URL is configured
  let indexerSync = null;
  if (process.env.DATABASE_URL) {
    const targets = loadContractTargetsFromManifest(manifestPath);
    const indexer = new StellarEventIndexer({
      databaseUrl: process.env.DATABASE_URL,
      targets,
    });
    try {
      indexerSync = await indexer.runOnce();
    } finally {
      await indexer.close();
    }
  }

  writeFileSync(
    evidenceOutPath,
    JSON.stringify({ ...result, indexerSync }, null, 2) + '\n',
    'utf8'
  );
  console.log(
    `✅ ResearchBot <-> DataAgent settled 1 XLM on Stellar Testnet! Settlement TX: ${result.agreement.releaseTxHash} (ledger ${result.agreement.settlementLedger})`
  );
  console.log(`✅ Full verifiable evidence written to ${evidenceOutPath}`);
}

main().catch((err) => {
  console.error('Phase 4 autonomous demo failed:', err);
  process.exit(1);
});
