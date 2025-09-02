import { NextResponse } from 'next/server';
import { verifyAccessAndIssueToken } from '@/lib/server/access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const body = await req.json();
  const code = String(body.code ?? '').trim().toLowerCase();

  const { ok, next, token, errorCode } = await verifyAccessAndIssueToken(code);

  const res = NextResponse.json({ ok, next, errorCode });

  if (ok && token) {
    res.headers.append(
      'Set-Cookie',
      [
        `auth_token=${encodeURIComponent(token)}`,
        'Path=/',
        'HttpOnly',
        process.env.NODE_ENV === 'production' ? 'Secure' : '',
        'SameSite=Lax',
        `Max-Age=${60 * 60 * 24 * 90}`, // 90 days
      ].filter(Boolean).join('; ')
    );
  }

  return res;
}
