import { NextResponse } from 'next/server';
import { cookies, headers } from 'next/headers';
import { resolveUserFromToken, getUserByAccessCode } from '@/lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const h = await headers();
  const bearer = h.get('authorization') || '';
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get('auth_token')?.value;

  let token = bearer.toLowerCase().startsWith('bearer ')
    ? bearer.slice(7)
    : cookieToken;

  if (!token && process.env.NODE_ENV !== 'production') {
    if (bearer.toLowerCase().startsWith('accesscode ')) {
      const code = bearer.slice('accesscode '.length).trim();
      const ctx = await getUserByAccessCode(code);
      if (ctx?.userId) token = `nawaah_token:${ctx.userId}`;
    }
  }

  if (!token) return NextResponse.json({ ok: false }, { status: 401 });

  const user = await resolveUserFromToken(token);
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });

  return NextResponse.json({ ok: true, user });
}
