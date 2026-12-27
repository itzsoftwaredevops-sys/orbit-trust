import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createOrbitTrustFromEnv } from '@orbit-trust/sdk/server';

export async function POST() {
  if (process.env.VERCEL === '1' || process.env.ORBIT_JUDGE_MODE === '1') {
    return NextResponse.json({ ok: false, error: { code: 'JUDGE_READ_ONLY' } }, { status: 404 });
  }
  const cookieStore = await cookies();
  const token = cookieStore.get('orbit_session')?.value;

  if (token) {
    try {
      const orbit = createOrbitTrustFromEnv(process.env);
      orbit.auth.setAccessToken(token);
      await orbit.auth.logout();
    } catch {
      // Best-effort backend session revocation; always clear client cookie below
    }
  }

  const response = NextResponse.json({ ok: true, loggedOut: true }, { status: 200 });
  response.cookies.set('orbit_session', '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
