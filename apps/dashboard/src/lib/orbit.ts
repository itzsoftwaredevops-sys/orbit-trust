import { createOrbitTrustFromEnv, type OrbitTrust } from '@orbit-trust/sdk/server';

export function isJudgeMode(): boolean {
  return process.env.VERCEL === '1' || process.env.ORBIT_JUDGE_MODE === '1';
}

export function getServerOrbitClient(): OrbitTrust {
  return createOrbitTrustFromEnv(process.env);
}

export function formatXlm(stroops: string | number | bigint | null | undefined): string {
  if (stroops === null || stroops === undefined || stroops === '') return '—';
  try {
    const raw = BigInt(String(stroops));
    const whole = raw / 10_000_000n;
    const frac = raw % 10_000_000n;
    if (frac === 0n) return `${whole.toString()} XLM`;
    const fracStr = frac.toString().padStart(7, '0').replace(/0+$/, '');
    return `${whole.toString()}.${fracStr} XLM`;
  } catch {
    return '—';
  }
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
