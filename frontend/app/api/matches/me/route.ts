import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { genId } from '@/lib/uuid';
import { ProductionDatabaseClient } from '@/lib/server/database/production';
import { log } from '@/lib/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: Request): Promise<Response> {
  const traceId = req?.headers?.get('x-trace-id') ?? genId();
  log.info('matches.me.start', { traceId });
  
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  if (!token) {
    log.warn('matches.me.unauthorized', { traceId });
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: { 'X-Trace-Id': traceId } }
    );
  }

  const db = new ProductionDatabaseClient();
  try {
    const matches = await db.getMatchesForUser(token);
    
    log.info('matches.me.retrieved', { 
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
    log.error('matches.me.error', { traceId, meta: { error: errorMessage } });
    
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
