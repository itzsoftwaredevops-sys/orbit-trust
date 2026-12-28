import { NextResponse } from 'next/server';
import { submitSignedSorobanTx } from '@/lib/soroban-server';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      signedXdr?: string;
      preparedXdr?: string;
      signatureHex?: string;
      publicKey?: string;
    };

    const result = await submitSignedSorobanTx({
      signedXdr: body.signedXdr,
      preparedXdr: body.preparedXdr,
      signatureHex: body.signatureHex,
      publicKey: body.publicKey,
    });

    return NextResponse.json({ ok: true, data: result }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'SUBMIT_FAILED',
          message: err instanceof Error ? err.message : 'Transaction submission failed',
        },
      },
      { status: 400 }
    );
  }
}
