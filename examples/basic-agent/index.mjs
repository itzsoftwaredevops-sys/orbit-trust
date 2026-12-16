import { OrbitTrust } from '../../packages/sdk/dist/index.js';

export async function runBasicAgentExample(baseUrl = process.env.ORBIT_TRUST_API_URL ?? 'http://127.0.0.1:4000/api/v1') {
  const orbit = new OrbitTrust({ baseUrl, network: 'stellar:testnet' });
  const [network, contracts, agents, indexer] = await Promise.all([
    orbit.network.getInfo(),
    orbit.network.getContracts(),
    orbit.agents.list({ limit: 10 }),
    orbit.network.getIndexerStatus(),
  ]);
  return {
    network: { protocolVersion: network.protocolVersion, latestLedger: network.latestLedger },
    contractsCount: Object.keys(contracts.contracts).length,
    agentsCount: agents.length,
    totalIndexedEvents: indexer?.totalIndexedEvents ?? 0,
  };
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`) {
  runBasicAgentExample().then((res) => console.log(JSON.stringify(res, null, 2)));
}
