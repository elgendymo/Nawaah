import { NextResponse } from 'next/server';
import { ProductionDatabaseClient } from '@/lib/server/database/production';

export async function POST(req: Request) {
  const { code } = await req.json();
  const db = new ProductionDatabaseClient();
  try {
    const out = await db.verifyAccessCode(code);
    const res = NextResponse.json({ next: out.next });
    res.cookies.set('auth_token', out.authToken, { httpOnly: true, sameSite: 'lax', path: '/' });
    return res;
  } catch (e: any) {
    const codeName = e?.code || 'server_error';
    const message = codeName === 'invalid_code' ? 'That code is not recognized.'
                  : codeName === 'code_already_used' ? 'This code is already in use.'
                  : 'Something went wrong. Please try again.';
    return NextResponse.json({ error: codeName, errorMessage: message }, { status: 400 });
  }
}
