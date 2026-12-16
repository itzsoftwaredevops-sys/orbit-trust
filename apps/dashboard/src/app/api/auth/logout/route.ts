import { NextResponse } from 'next/server';

export async function POST() {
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
