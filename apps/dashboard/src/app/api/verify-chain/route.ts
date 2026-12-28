import { NextResponse } from 'next/server';
import {
  createCachedChainVerifier,
  defaultFetchJson,
  defaultRpcCall,
} from '@/lib/chain-verifier';
import { getLiveOnChainCounts } from '@/lib/soroban-server';

export const dynamic = 'force-dynamic';

const CACHE_TTL_MS = 15_000;
const FORCE_COOLDOWN_MS = 3_000;

const getVerifiedReport = createCachedChainVerifier(
  () => {
    const apiV1Base = (process.env.ORBIT_TRUST_API_URL ?? 'http://127.0.0.1:4000/api/v1').replace(
      /\/+$/,
      ''
    );
    return {
      rpcCall: defaultRpcCall,
      fetchJson: defaultFetchJson,
      readContractState: getLiveOnChainCounts,
      apiV1Base,
    };
  },
  {
    ttlMs: CACHE_TTL_MS,
    forceCooldownMs: FORCE_COOLDOWN_MS,
  }
);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const force = searchParams.get('force') === '1';

  const report = await getVerifiedReport(force);

  return NextResponse.json(report, {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
  });
}
