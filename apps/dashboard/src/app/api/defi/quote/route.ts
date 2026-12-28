import { NextResponse } from 'next/server';
import { getSdexQuote, type SdexDirection } from '@/lib/soroban-server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawDir = searchParams.get('direction') ?? 'XLM_TO_USDC';
    const direction: SdexDirection = rawDir === 'USDC_TO_XLM' ? 'USDC_TO_XLM' : 'XLM_TO_USDC';
    const amount = searchParams.get('amount') ?? '10';

    const quote = await getSdexQuote({ direction, amount });
    return NextResponse.json(
      { ok: true, data: quote },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'DEFI_QUOTE_FAILED',
          message: err instanceof Error ? err.message : 'Unable to fetch SDEX quote',
        },
      },
      { status: 400 }
    );
  }
}
