import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { DatabaseFactory } from '@/lib/server/database/factory';
import { logger } from '@/lib/logging';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface UserResponse {
  active: boolean;
  name?: string;
  email?: string;
  community?: string;
}

export async function GET(req: Request): Promise<Response> {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;

  if (!token) {
    return NextResponse.json<UserResponse>({ active: false });
  }

  const db = DatabaseFactory.createClient();
  try {
    const active = await db.isUserActive(token);
    
    // Get additional user information
    const userId = await db.userIdFromToken(token);
    const userResult = await db.getUserById(userId);
    const profileResult = await db.getProfileByUserId(userId);
    
    let name = 'User';
    let email = '';
    let community = '';
    
    if (userResult.data) {
      email = userResult.data.email || '';
      
      // Get community information
      if (userResult.data.communityPoolId) {
        const communityResult = await db.getCommunityPoolById(userResult.data.communityPoolId);
        if (communityResult.data) {
          community = communityResult.data.name || '';
        }
      }
    }
    
    if (profileResult.data) {
      const firstName = profileResult.data.firstName || '';
      const lastName = profileResult.data.lastName || '';
      name = `${firstName} ${lastName}`.trim() || email.split('@')[0] || 'User';
    }
    
    return NextResponse.json<UserResponse>({ 
      active,
      name,
      email,
      community
    });
  } catch (error: unknown) {
    logger.error('User info fetch failed', {}, error as Error);
    return NextResponse.json<UserResponse>({ active: false });
  }
}
