import { OrbitTrust } from './client.js';

export * from './browser.js';

function parseBoundedInt(raw: string | undefined, min: number, max: number): number | undefined {
  if (!raw || !/^\d+$/.test(raw.trim())) return undefined;
  const n = Number(raw.trim());
  if (!Number.isFinite(n)) return undefined;
  return Math.min(max, Math.max(min, n));
}

/**
 * Node / Next.js Server Component helper that initializes OrbitTrust from server-side env vars.
 * Never call this in browser bundles.
 */
export function createOrbitTrustFromEnv(
  env: Record<string, string | undefined> = process.env
): OrbitTrust {
  const baseUrl = env.ORBIT_TRUST_API_URL ?? 'http://127.0.0.1:4000/api/v1';
  const accessToken = env.ORBIT_TRUST_ACCESS_TOKEN;
  const judgeMode = env.ORBIT_JUDGE_MODE === '1' || env.VERCEL === '1';

  const timeoutMs =
    parseBoundedInt(env.ORBIT_TRUST_API_TIMEOUT_MS, 1_000, 60_000) ??
    (judgeMode ? 18_000 : undefined);
  const maxRetries =
    parseBoundedInt(env.ORBIT_TRUST_API_MAX_RETRIES, 0, 3) ??
    (judgeMode ? 2 : undefined);
  const retryDelayMs =
    parseBoundedInt(env.ORBIT_TRUST_API_RETRY_DELAY_MS, 100, 5_000) ??
    (judgeMode ? 1_500 : undefined);

  return new OrbitTrust({
    baseUrl,
    network: 'stellar:testnet',
    accessToken,
    timeoutMs,
    maxRetries,
    retryDelayMs,
  });
}
