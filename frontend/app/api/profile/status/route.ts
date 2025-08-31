import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { genId } from '@/lib/uuid';
import { ProductionDatabaseClient } from '@/lib/server/database/production';
import { log } from '@/lib/log';

interface ProfileStatusResponse {
  hasProfile: boolean;
  isComplete: boolean;
  hasContact: boolean;
  hasPhase1: boolean;
  hasPhase2: boolean;
  errorCode?: string;
  traceId: string;
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: Request): Promise<NextResponse<ProfileStatusResponse>> {
  const traceId = req?.headers?.get('x-trace-id') ?? genId();
  log.info('profile.status.start', { traceId });
  
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  if (!token) {
    log.warn('profile.status.unauthorized', { traceId });
    return NextResponse.json<ProfileStatusResponse>(
      { 
        hasProfile: false, 
        isComplete: false,
        hasContact: false,
        hasPhase1: false,
        hasPhase2: false,
        errorCode: 'unauthorized', 
        traceId 
      },
      { status: 401 }
    );
  }

  const db = new ProductionDatabaseClient();
  try {
    const status = await db.getProfileStatus(token);
    
    log.info('profile.status.retrieved', { 
      traceId, 
      meta: { 
        hasProfile: status.hasProfile,
        isComplete: status.isComplete
      } 
    });
    
    return NextResponse.json<ProfileStatusResponse>({
      ...status,
      traceId
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    log.error('profile.status.error', { traceId, meta: { error: errorMessage } });
    return NextResponse.json<ProfileStatusResponse>(
      { 
        hasProfile: false, 
        isComplete: false,
        hasContact: false,
        hasPhase1: false,
        hasPhase2: false,
        errorCode: 'server_error', 
        traceId 
      },
      { status: 500 }
    );
  }
}

export async function POST(req: Request): Promise<Response> {
  return NextResponse.json({ error: 'Not implemented' }, { status: 501 });
}
