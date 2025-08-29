import { NextResponse } from 'next/server';
import { ProductionDatabaseClient } from '@/lib/server/database/production.server';
import { cookies } from 'next/headers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(req: Request) {
  const { email, phone } = await req.json();
  const db = new ProductionDatabaseClient();
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  if (!token) {
    return NextResponse.json(
      { ok: false, next: 'collect_contact', errorCode: 'unauthorized' },
      { status: 401 }
    );
  }

  try {
    await db.saveContactForCurrentUser({ token, email, phone });
    return NextResponse.json({ ok: true, next: 'dashboard' });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, next: 'collect_contact', errorCode: 'server_error' },
      { status: 500 }
    );
  }
}
