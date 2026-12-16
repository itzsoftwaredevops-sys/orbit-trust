import { OrbitTrust } from '../../packages/sdk/dist/index.js';

export async function runPaidHttpExample(baseUrl = process.env.ORBIT_TRUST_API_URL ?? 'http://127.0.0.1:4000/api/v1') {
  const orbit = new OrbitTrust({ baseUrl, network: 'stellar:testnet' });
  const [protocols, x402Supported, mpp, receipts, demoEvidence] = await Promise.all([
    orbit.payments.getProtocols(),
    orbit.payments.getX402Supported(),
    orbit.payments.getMppCapabilities(),
    orbit.receipts.list({ limit: 10 }),
    orbit.payments.getDemoEvidence(),
  ]);
  return {
    protocols,
    x402Supported,
    mppStellarSupported: mpp?.stellarMethodSupported,
    persistedReceiptsCount: receipts.length,
    demoTxHash: demoEvidence?.receipt?.transactionHash ?? null,
  };
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`) {
  runPaidHttpExample().then((res) => console.log(JSON.stringify(res, null, 2)));
}
