import { OrbitTrust } from './client.js';

export * from './browser.js';

/**
 * Node / Next.js Server Component helper that initializes OrbitTrust from server-side env vars.
 * Never call this in browser bundles.
 */
export function createOrbitTrustFromEnv(
  env: Record<string, string | undefined> = process.env
): OrbitTrust {
  const baseUrl = env.ORBIT_TRUST_API_URL ?? 'http://127.0.0.1:4000/api/v1';
  const accessToken = env.ORBIT_TRUST_ACCESS_TOKEN;
  return new OrbitTrust({
    baseUrl,
    network: 'stellar:testnet',
    accessToken,
  });
}
