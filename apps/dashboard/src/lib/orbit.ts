import { createOrbitTrustFromEnv, type OrbitTrust } from '@orbit-trust/sdk/server';

export function getServerOrbitClient(): OrbitTrust {
  return createOrbitTrustFromEnv(process.env);
}

export async function safeQuery<T>(fn: () => Promise<T>, fallback: T): Promise<{ data: T; error: string | null }> {
  try {
    const data = await fn();
    return { data, error: null };
  } catch (err) {
    return {
      data: fallback,
      error: err instanceof Error ? err.message : 'Unable to reach ORBIT TRUST API',
    };
  }
}
