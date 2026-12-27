import { NextResponse } from 'next/server';
import { createOrbitTrustFromEnv } from '@orbit-trust/sdk/server';

export async function POST(request: Request) {
  if (process.env.VERCEL === '1' || process.env.ORBIT_JUDGE_MODE === '1') {
    return NextResponse.json({ ok: false, error: { code: 'JUDGE_READ_ONLY' } }, { status: 404 });
  }
  try {
    const body = (await request.json()) as { email?: string; password?: string };
    if (!body.email || !body.password) {
      return NextResponse.json(
        { ok: false, error: { code: 'VALIDATION_ERROR', message: 'Email and password are required' } },
        { status: 400 }
      );
    }

    const orbit = createOrbitTrustFromEnv(process.env);
    const session = await orbit.auth.login({ email: body.email, password: body.password });

    const response = NextResponse.json({ ok: true, user: session.user }, { status: 200 });
    response.cookies.set('orbit_session', session.accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'AUTH_FAILED',
          message: err instanceof Error ? err.message : 'Authentication failed',
        },
      },
      { status: 401 }
    );
  }
}
