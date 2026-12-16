#!/usr/bin/env node
/**
 * Verifies live Stellar Testnet Soroban RPC connectivity, health, and protocol version.
 */
const rpcUrl = process.env.STELLAR_RPC_URL || 'https://soroban-testnet.stellar.org';

async function rpcCall(method) {
  const res = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} calling ${method}`);
  }
  const data = await res.json();
  if (data.error) {
    throw new Error(`RPC error on ${method}: ${JSON.stringify(data.error)}`);
  }
  return data.result;
}

try {
  const [health, network] = await Promise.all([rpcCall('getHealth'), rpcCall('getNetwork')]);
  console.log(
    JSON.stringify(
      {
        rpcUrl,
        status: health.status,
        latestLedger: health.latestLedger,
        protocolVersion: network.protocolVersion,
        passphrase: network.passphrase,
        friendbotUrl: network.friendbotUrl,
      },
      null,
      2
    )
  );
  if (health.status !== 'healthy') {
    process.exitCode = 1;
  }
} catch (err) {
  console.error('Stellar Testnet connectivity check failed:', err.message);
  process.exitCode = 1;
}
