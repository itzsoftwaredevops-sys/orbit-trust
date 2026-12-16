#!/usr/bin/env node
/**
 * ORBIT TRUST — Reproducible PostgreSQL Migration Runner
 *
 * Applies ordered SQL migrations from infrastructure/database/migrations/
 * inside transactions, recording version + SHA-256 checksum in schema_migrations.
 *
 * Usage:
 *   node scripts/db-migrate.mjs           # apply pending migrations
 *   node scripts/db-migrate.mjs --down    # rollback latest migration (disposable DB only)
 *   node scripts/db-migrate.mjs --status  # print applied migrations
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';

const { Client } = pg;
const MIGRATIONS_DIR = resolve(process.cwd(), 'infrastructure/database/migrations');
const DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://orbit:orbit_dev_password@127.0.0.1:5433/orbit_trust';

function sha256(content) {
  return createHash('sha256').update(content.replace(/\r\n/g, '\n'), 'utf8').digest('hex');
}

async function ensureMigrationsTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      checksum CHAR(64) NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

async function main() {
  const mode = process.argv[2] || '--up';
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  try {
    await ensureMigrationsTable(client);

    if (mode === '--status') {
      const { rows } = await client.query(
        'SELECT version, checksum, applied_at FROM schema_migrations ORDER BY version ASC'
      );
      console.log(JSON.stringify({ databaseUrl: DATABASE_URL.replace(/:[^:@]+@/, ':***@'), applied: rows }, null, 2));
      return;
    }

    if (mode === '--down') {
      const { rows } = await client.query(
        'SELECT version FROM schema_migrations ORDER BY version DESC LIMIT 1'
      );
      if (rows.length === 0) {
        console.log('No migrations to roll back.');
        return;
      }
      const latest = rows[0].version;
      const downFile = resolve(MIGRATIONS_DIR, `${latest}.down.sql`);
      const sql = readFileSync(downFile, 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('DELETE FROM schema_migrations WHERE version = $1', [latest]);
        await client.query('COMMIT');
        console.log(`✅ Rolled back migration ${latest}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
      return;
    }

    // Apply pending *.sql (excluding *.down.sql)
    const files = readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql') && !f.endsWith('.down.sql'))
      .sort();

    const { rows: appliedRows } = await client.query(
      'SELECT version, checksum FROM schema_migrations'
    );
    const appliedMap = new Map(appliedRows.map((r) => [r.version, r.checksum]));

    for (const file of files) {
      const version = file.replace(/\.sql$/, '');
      const sql = readFileSync(resolve(MIGRATIONS_DIR, file), 'utf8');
      const checksum = sha256(sql);

      if (appliedMap.has(version)) {
        if (appliedMap.get(version) !== checksum) {
          throw new Error(
            `Migration checksum mismatch for ${version}: expected ${appliedMap.get(version)}, got ${checksum}`
          );
        }
        console.log(`⏭️  Migration ${version} already applied (${checksum.slice(0, 12)})`);
        continue;
      }

      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(
          'INSERT INTO schema_migrations (version, checksum) VALUES ($1, $2)',
          [version, checksum]
        );
        await client.query('COMMIT');
        console.log(`✅ Applied migration ${version} (sha256=${checksum.slice(0, 12)})`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
