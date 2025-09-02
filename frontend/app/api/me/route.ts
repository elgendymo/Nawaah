import { NextResponse } from 'next/server';
import { cookies, headers } from 'next/headers';
import { resolveUserFromToken } from '@/lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const h = headers();
  const bearer = h.get('authorization') || '';
  const cookieToken = cookies().get('auth_token')?.value;

  const raw = bearer.toLowerCase().startsWith('bearer ')
    ? bearer.slice(7)
    : cookieToken;

  if (!raw) return NextResponse.json({ ok: false }, { status: 401 });

  const user = await resolveUserFromToken(raw);
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });

  return NextResponse.json({ ok: true, user });
}
