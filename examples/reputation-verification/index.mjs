import { OrbitTrust } from '../../packages/sdk/dist/index.js';

const DATA_AGENT_ID = '081ea8e930f815fa380360993555c337359dc19b009dc5735870ce2510f176c2';

export async function runReputationExample(baseUrl = process.env.ORBIT_TRUST_API_URL ?? 'http://127.0.0.1:4000/api/v1') {
  const orbit = new OrbitTrust({ baseUrl, network: 'stellar:testnet' });
  const [profile, methodology, leaderboard, records] = await Promise.all([
    orbit.reputation.getAgent(DATA_AGENT_ID),
    orbit.reputation.getMethodology(),
    orbit.reputation.getLeaderboard({ minRecords: 1 }),
    orbit.reputation.getRecords(DATA_AGENT_ID, { limit: 10 }),
  ]);

  let rpcVerified = null;
  if (records.length > 0 && typeof records[0].record_id_hex === 'string') {
    rpcVerified = await orbit.reputation.verifyRecord(records[0].record_id_hex);
  }

  return {
    agentIdHex: profile.agentIdHex,
    scoreVersion: profile.score.scoreVersion,
    compositeScoreBps: profile.score.compositeScoreBps,
    confidenceTier: profile.score.confidenceTier,
    verifiedRecordCount: profile.score.verifiedRecordCount,
    leaderboardSize: leaderboard.length,
    methodologyVersion: methodology?.scoreVersion,
    firstRecordRpcVerified: rpcVerified?.verifiedOnChain ?? false,
  };
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`) {
  runReputationExample().then((res) => console.log(JSON.stringify(res, null, 2)));
}
