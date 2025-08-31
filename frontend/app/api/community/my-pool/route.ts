import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { DatabaseFactory } from '@/lib/server/database/factory';
import { logger } from '@/lib/logging';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface CommunityPoolResponse {
  name: string;
  id?: string;
}

export async function GET(req: Request): Promise<Response> {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;

  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = DatabaseFactory.createClient();
  try {
    // Get user ID from token
    const userId = await db.userIdFromToken(token);
    const userResult = await db.getUserById(userId);
    
    if (userResult.error || !userResult.data?.communityPoolId) {
      return NextResponse.json({ error: 'User not found or no community assigned' }, { status: 404 });
    }
    
    // Get community pool information
    const communityResult = await db.getCommunityPoolById(userResult.data.communityPoolId);
    
    if (communityResult.error || !communityResult.data) {
      return NextResponse.json({ error: 'Community pool not found' }, { status: 404 });
    }
    
    return NextResponse.json<CommunityPoolResponse>({
      name: communityResult.data.name,
      id: communityResult.data.id
    });
  } catch (error: unknown) {
    logger.error('Community pool fetch failed', {}, error as Error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: Request): Promise<Response> {
  return NextResponse.json({ error: 'Not implemented' }, { status: 501 });
}
