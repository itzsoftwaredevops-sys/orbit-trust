import { NextResponse } from 'next/server';
import { getAccountBalance, getLiveOnChainCounts, TESTNET_CONTRACTS } from '@/lib/soroban-server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const publicKey = searchParams.get('publicKey');

    const [counts, balance] = await Promise.all([
      getLiveOnChainCounts(),
      publicKey ? getAccountBalance(publicKey) : Promise.resolve(null),
    ]);

    return NextResponse.json(
      {
        ok: true,
        data: {
          network: 'stellar:testnet',
          contracts: TESTNET_CONTRACTS,
          counts,
          account: balance,
        },
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'ACCOUNT_LOOKUP_FAILED',
          message: err instanceof Error ? err.message : 'Failed to query Stellar Testnet',
        },
      },
      { status: 400 }
    );
  }
}
