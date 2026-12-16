#!/usr/bin/env node
import { buildApp } from './app.js';

async function main() {
  const { app, config } = await buildApp();

  const shutdown = async () => {
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await app.listen({ port: config.port, host: config.host });
  console.log(`ORBIT TRUST API listening on http://${config.host}:${config.port}`);
}

main().catch((err) => {
  console.error('Failed to start ORBIT TRUST API:', err);
  process.exit(1);
});
