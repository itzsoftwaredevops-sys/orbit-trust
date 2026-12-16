#!/usr/bin/env node
import {
  StellarEventIndexer,
  loadContractTargetsFromManifest,
} from './indexer.js';

const DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://orbit:orbit_dev_password@127.0.0.1:5433/orbit_trust';
const POLL_INTERVAL_MS = Number(process.env.INDEXER_POLL_INTERVAL_MS || '15000');

async function main() {
  const once = process.argv.includes('--once');
  const backfillArg = process.argv.find((a) => a.startsWith('--from-ledger='));
  const overrideStartLedger = backfillArg ? Number(backfillArg.split('=')[1]) : undefined;

  const targets = loadContractTargetsFromManifest();
  const indexer = new StellarEventIndexer({ databaseUrl: DATABASE_URL, targets });

  let running = true;
  const shutdown = async () => {
    running = false;
    indexer.stop();
    await indexer.close();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  if (once) {
    const summaries = await indexer.runOnce(overrideStartLedger);
    console.log(JSON.stringify(summaries, null, 2));
    await indexer.close();
    return;
  }

  while (running) {
    await indexer.runOnce();
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }
}

main().catch((err) => {
  console.error('Event indexer failed:', err);
  process.exit(1);
});
