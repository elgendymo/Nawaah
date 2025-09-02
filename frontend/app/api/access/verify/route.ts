import { NextResponse } from 'next/server';
import { verifyAccessAndIssueToken } from '@/lib/server/access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const body = await req.json();
  const code = String(body.code ?? '').trim().toLowerCase();

  const { ok, next, token, progress, userId, poolId, errorCode, traceId } = await verifyAccessAndIssueToken(code);

  const res = NextResponse.json(
    { ok, next, progress, userId, poolId, authToken: token, errorCode, traceId },
    { headers: { 'Cache-Control': 'no-store' } }
  );

  if (ok && token) {
    const parts = [
      `auth_token=${encodeURIComponent(token)}`,
      'Path=/',
      'HttpOnly',
      process.env.NODE_ENV === 'production' ? 'Secure' : '',
      'SameSite=Lax',
      `Max-Age=${60 * 60 * 24 * 90}`,
    ];
    if (process.env.AUTH_COOKIE_DOMAIN) parts.push(`Domain=${process.env.AUTH_COOKIE_DOMAIN}`);
    res.headers.append('Set-Cookie', parts.filter(Boolean).join('; '));
  }

  return res;
}
