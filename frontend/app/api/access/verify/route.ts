import { NextResponse } from 'next/server';
import { ProductionDatabaseClient } from '@/lib/server/database/production.server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(req: Request) {
  const { code } = await req.json();
  const db = new ProductionDatabaseClient();
  try {
    const out = await db.verifyAccessCode(code);
    const res = NextResponse.json({ ok: true, next: out.next });
    res.cookies.set('auth_token', out.authToken, { httpOnly: true, sameSite: 'lax', path: '/' });
    return res;
  } catch (e: any) {
    const codeName = e?.code || 'server_error';
    const next = codeName === 'code_already_used' ? 'dashboard' : 'enter_email';
    return NextResponse.json({ ok: false, next, errorCode: codeName }, { status: 400 });
  }
}
