import { NextResponse } from 'next/server';
import { ProductionDatabaseClient } from '@/lib/server/database/production';
import { cookies } from 'next/headers';
import { ApiResponse } from '@/types/api';
import { logger } from '@/lib/logging';

interface UserActiveResponse {
  active: boolean;
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(): Promise<NextResponse<UserActiveResponse>> {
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
    // Log error but don't expose to client
    logger.error('User active check failed', {}, error);
    return NextResponse.json<UserActiveResponse>({ active: false });
  }
}
