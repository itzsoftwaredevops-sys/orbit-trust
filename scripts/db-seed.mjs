#!/usr/bin/env node
/**
 * ORBIT TRUST — Disposable Development Seed Script
 *
 * Seeds an idempotent local dev operator account and initializes indexer cursors
 * from deployments/testnet/deployment-manifest.json. Never fabricates on-chain
 * transactions or confirmed settlements.
 */
import { randomBytes, scryptSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';

const { Client } = pg;
const DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://orbit:orbit_dev_password@127.0.0.1:5433/orbit_trust';
const MANIFEST_PATH = resolve(process.cwd(), 'deployments/testnet/deployment-manifest.json');

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

async function main() {
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  try {
    // Idempotent disposable dev user
    const devEmail = 'dev-operator@orbit-trust.local';
    const devPasswordHash = hashPassword('OrbitDevPass!2026');
    await client.query(
      `INSERT INTO users (email, display_name, password_hash, role)
       VALUES ($1, $2, $3, 'operator')
       ON CONFLICT (email) DO NOTHING`,
      [devEmail, 'ORBIT Local Operator', devPasswordHash]
    );

    // Seed initial indexer cursors anchored to each contract's real deployment ledger
    const contracts = Object.values(manifest.contracts);
    for (const c of contracts) {
      const startLedger = Math.max(1, Number(c.deploymentLedger) - 1);
      await client.query(
        `INSERT INTO indexer_cursors (network, contract_id, contract_name, last_processed_ledger, last_run_status)
         VALUES ('testnet', $1, $2, $3, 'IDLE')
         ON CONFLICT (network, contract_id) DO NOTHING`,
        [c.contractId, c.contractName, startLedger]
      );
    }

    console.log('✅ Seeded disposable dev operator and Testnet contract indexer cursors.');
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
