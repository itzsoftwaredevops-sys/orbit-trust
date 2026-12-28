import { NextResponse } from 'next/server';
import {
  defaultFetchJson,
  defaultRpcCall,
  runChainVerification,
  type ChainVerificationReport,
} from '@/lib/chain-verifier';
import { getLiveOnChainCounts } from '@/lib/soroban-server';

export const dynamic = 'force-dynamic';

const CACHE_TTL_MS = 15_000;
const FORCE_COOLDOWN_MS = 3_000;

let cachedReport: { report: ChainVerificationReport; cachedAt: number } | null = null;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const force = searchParams.get('force') === '1';
  const now = Date.now();

  if (cachedReport) {
    const age = now - cachedReport.cachedAt;
    if ((!force && age < CACHE_TTL_MS) || (force && age < FORCE_COOLDOWN_MS)) {
      return NextResponse.json(cachedReport.report, {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
      });
    }
  }

  const apiV1Base = (process.env.ORBIT_TRUST_API_URL ?? 'http://127.0.0.1:4000/api/v1').replace(
    /\/+$/,
    ''
  );

  const report = await runChainVerification({
    rpcCall: defaultRpcCall,
    fetchJson: defaultFetchJson,
    readContractState: getLiveOnChainCounts,
    apiV1Base,
  });

  cachedReport = { report, cachedAt: now };

  return NextResponse.json(report, {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
  });
}
