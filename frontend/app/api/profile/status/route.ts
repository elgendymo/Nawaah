import { NextResponse } from 'next/server';
import { cookies, headers } from 'next/headers';
import { resolveUserFromToken, getUserByAccessCode } from '@/lib/server/auth';
import { DatabaseFactory } from '@/lib/server/database';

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

  const db = DatabaseFactory.createClient();
  try {
    const status = await db.getProfileStatus(user.id);
    if (status.error) return NextResponse.json({ ok: false }, { status: 500 });
    return NextResponse.json(
      { ok: true, ...status.data },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } finally {
    await db.close();
  }
}

