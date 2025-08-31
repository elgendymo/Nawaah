import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { genId } from '@/lib/uuid';
import { DatabaseFactory } from '@/lib/server/database';
import { logger } from '@/lib/logging';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: Request): Promise<Response> {
  const traceId = req?.headers?.get('x-trace-id') ?? genId();
  logger.info('matches.me.start', { traceId });
  
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  if (!token) {
    logger.warn('matches.me.unauthorized', { traceId });
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: { 'X-Trace-Id': traceId } }
    );
  }

  const db = DatabaseFactory.createClient();
  try {
    const userId = await db.userIdFromToken(token);
    const result = await db.getMatchesForSeeker(userId);
    const matches = result.error ? [] : (result.data || []);
    
    logger.info('matches.me.retrieved', { 
      traceId, 
      meta: { 
        matchCount: matches.length
      } 
    });
    
    return NextResponse.json({
      matches,
      traceId
    }, {
      headers: { 'X-Trace-Id': traceId }
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('matches.me.error', { traceId, meta: { error: errorMessage } });
    
    // Return empty matches array for now instead of error to allow dashboard to load
    return NextResponse.json({
      matches: [],
      traceId
    }, {
      headers: { 'X-Trace-Id': traceId }
    });
  }
}

export async function POST(req: Request): Promise<Response> {
  return NextResponse.json({ error: 'Not implemented' }, { status: 501 });
}
