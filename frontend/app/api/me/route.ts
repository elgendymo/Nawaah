import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { ProductionDatabaseClient } from '@/lib/server/database/production';
import { logger } from '@/lib/logging';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface UserActiveResponse {
  active: boolean;
}

export async function GET(req: Request): Promise<Response> {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;

  if (!token) {
    return NextResponse.json<UserActiveResponse>({ active: false });
  }

  const db = new ProductionDatabaseClient();
  try {
    const active = await db.isUserActive(token);
    return NextResponse.json<UserActiveResponse>({ active });
  } catch (error: unknown) {
    logger.error('User active check failed', {}, error as Error);
    return NextResponse.json<UserActiveResponse>({ active: false });
  }
}
