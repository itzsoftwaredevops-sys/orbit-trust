import { NextResponse } from 'next/server';
import { getOnChainReputationSummary, TESTNET_CONTRACTS } from '@/lib/soroban-server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const agentId = searchParams.get('agentId') ?? '';
    const summary = await getOnChainReputationSummary(agentId);
    return NextResponse.json(
      {
        ok: true,
        data: {
          agentIdHex: agentId.toLowerCase(),
          contractId: TESTNET_CONTRACTS.reputationRegistry,
          network: 'stellar:testnet',
          summary,
        },
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'REPUTATION_LOOKUP_FAILED',
          message: err instanceof Error ? err.message : 'Failed to read ReputationRegistry',
        },
      },
      { status: 400 }
    );
  }
}
