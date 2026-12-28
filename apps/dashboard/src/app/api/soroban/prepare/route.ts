import { NextResponse } from 'next/server';
import {
  ALLOWED_SOROBAN_ACTIONS,
  prepareSorobanAction,
  type SorobanAction,
} from '@/lib/soroban-server';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: string;
      sourcePublicKey?: string;
      args?: Record<string, unknown>;
    };
    if (!body.action || !ALLOWED_SOROBAN_ACTIONS.includes(body.action as SorobanAction)) {
      return NextResponse.json(
        { ok: false, error: { code: 'UNSUPPORTED_ACTION', message: 'Unsupported Soroban action' } },
        { status: 400 }
      );
    }
    if (!body.sourcePublicKey) {
      return NextResponse.json(
        { ok: false, error: { code: 'MISSING_SOURCE', message: 'sourcePublicKey is required' } },
        { status: 400 }
      );
    }

    const prepared = await prepareSorobanAction({
      action: body.action as SorobanAction,
      sourcePublicKey: body.sourcePublicKey,
      args: body.args ?? {},
    });

    return NextResponse.json({ ok: true, data: prepared }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'PREPARE_FAILED',
          message: err instanceof Error ? err.message : 'Failed to prepare Soroban transaction',
        },
      },
      { status: 400 }
    );
  }
}
