import { NextResponse } from 'next/server';
import { getAccountPortfolio, TESTNET_USDC_ISSUER } from '@/lib/soroban-server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const publicKey = searchParams.get('publicKey');
    if (!publicKey) {
      return NextResponse.json(
        { ok: false, error: { code: 'MISSING_PUBLIC_KEY', message: 'publicKey is required' } },
        { status: 400 }
      );
    }
    const portfolio = await getAccountPortfolio(publicKey);
    return NextResponse.json(
      {
        ok: true,
        data: {
          network: 'stellar:testnet',
          usdcIssuer: TESTNET_USDC_ISSUER,
          ...portfolio,
        },
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'PORTFOLIO_LOOKUP_FAILED',
          message: err instanceof Error ? err.message : 'Failed to load portfolio balances',
        },
      },
      { status: 400 }
    );
  }
}
