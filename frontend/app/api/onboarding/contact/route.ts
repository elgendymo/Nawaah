import { NextResponse } from 'next/server';
import { ProductionDatabaseClient } from '@/lib/server/database/production';
import { cookies } from 'next/headers';

export async function POST(req: Request) {
  const { email, phone } = await req.json();
  const db = new ProductionDatabaseClient();
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  if (!token) return NextResponse.json({ error: 'unauthorized', errorMessage: 'Please sign in again.' }, { status: 401 });

  try {
    await db.saveContactForCurrentUser({ token, email, phone });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: 'server_error', errorMessage: 'Could not save your contact.' }, { status: 500 });
  }
}
