import { NextResponse } from 'next/server';
import { fundTestnetFriendbot } from '@/lib/soroban-server';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { publicKey?: string };
    if (!body.publicKey) {
      return NextResponse.json(
        { ok: false, error: { code: 'MISSING_PUBLIC_KEY', message: 'publicKey is required' } },
        { status: 400 }
      );
    }
    const result = await fundTestnetFriendbot(body.publicKey);
    return NextResponse.json({ ok: true, data: result }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'FRIENDBOT_FAILED',
          message: err instanceof Error ? err.message : 'Friendbot funding failed',
        },
      },
      { status: 400 }
    );
  }
}
