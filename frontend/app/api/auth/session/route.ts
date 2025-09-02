import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(req: Request) {
  try {
    const { token } = await req.json();
    if (!token || typeof token !== 'string') {
      return NextResponse.json({ ok: false, errorCode: 'bad_request' }, { status: 400 });
    }
    const res = NextResponse.json({ ok: true });
    // 90 days, HttpOnly, Secure, SameSite=Lax so it works on same-site navigations
    res.cookies.set('auth_token', token, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 90,
    });
    return res;
  } catch {
    return NextResponse.json({ ok: false, errorCode: 'server_error' }, { status: 500 });
  }
}

