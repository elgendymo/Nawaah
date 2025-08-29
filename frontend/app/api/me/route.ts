import { NextResponse } from 'next/server';
import { ProductionDatabaseClient } from '@/lib/server/database/production.server';
import { cookies } from 'next/headers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  if (!token) return NextResponse.json({ active: false });
  const db = new ProductionDatabaseClient();
  try {
    const active = await db.isUserActive(token);
    return NextResponse.json({ active });
  } catch {
    return NextResponse.json({ active: false });
  }
}
