import { NextResponse } from 'next/server';
import { DatabaseFactory } from '@/lib/server/database/factory';
import { createRequestLogger, LogUtils } from '@/lib/logging';
import { genId } from '@/lib/uuid';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(req: Request): Promise<Response> {
  const traceId = LogUtils.getTraceIdFromHeaders(
    Object.fromEntries(req.headers.entries())
  );
  const logger = createRequestLogger(traceId, genId(), undefined, {
    method: 'POST',
    url: '/api/matches/trigger-batch',
    userAgent: LogUtils.getUserAgent(Object.fromEntries(req.headers.entries())),
    ip: LogUtils.getClientIp(Object.fromEntries(req.headers.entries())),
  });

  logger.info('Batch matching triggered');

  try {
    const payload = await req.json();
    const { communityPoolId, triggeredBy = 'api', force = false } = payload;

    if (!communityPoolId) {
      return NextResponse.json(
        { success: false, error: 'communityPoolId is required' },
        { status: 400, headers: { 'X-Trace-Id': traceId } }
      );
    }

    // Authorization check (simple admin key check for now)
    const authHeader = req.headers.get('authorization');
    const validAdminKeys = ['dev-admin-key-not-secure', process.env.ADMIN_API_KEY];
    const providedKey = authHeader?.replace('Bearer ', '');
    
    if (!providedKey || !validAdminKeys.includes(providedKey)) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401, headers: { 'X-Trace-Id': traceId } }
      );
    }

    const db = DatabaseFactory.createClient();
    
    // Get active seekers in the community
    const seekersResult = await db.getActiveSeekers();
    if (seekersResult.error || !seekersResult.data) {
      logger.warn('Failed to get active seekers', {}, new Error(seekersResult.error?.message));
      return NextResponse.json(
        { success: false, error: 'Failed to get active seekers' },
        { status: 500, headers: { 'X-Trace-Id': traceId } }
      );
    }

    const communitySeekerId = seekersResult.data
      .filter(seeker => seeker.communityPoolId === communityPoolId)
      .map(seeker => seeker.id);

    logger.info(`Found ${communitySeekerId.length} seekers in community ${communityPoolId}`);

    if (communitySeekerId.length === 0) {
      return NextResponse.json(
        { success: true, message: 'No active seekers found in community', matches: [] },
        { headers: { 'X-Trace-Id': traceId } }
      );
    }

    // For now, just return a placeholder response since matching service is not fully implemented
    const results = communitySeekerId.map(seekerId => ({
      seekerId,
      matches: 0,
      success: true,
      message: 'Matching endpoint called successfully (implementation pending)'
    }));

    const totalMatches = results.reduce((sum, result) => sum + result.matches, 0);
    const successfulSeekers = results.filter(result => result.success).length;

    logger.info(`Batch matching completed: ${totalMatches} matches generated for ${successfulSeekers}/${communitySeekerId.length} seekers`);

    return NextResponse.json(
      {
        success: true,
        communityPoolId,
        seekers: communitySeekerId.length,
        successful: successfulSeekers,
        totalMatches,
        results,
        triggeredBy
      },
      { headers: { 'X-Trace-Id': traceId } }
    );

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logger.warn('Batch matching failed', {}, error instanceof Error ? error : new Error(String(error)));
    
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500, headers: { 'X-Trace-Id': traceId } }
    );
  }
}

export async function GET(req: Request): Promise<Response> {
  return NextResponse.json(
    { 
      message: 'Matching trigger endpoint. Use POST to trigger matching.',
      usage: 'POST with { "communityPoolId": "string", "triggeredBy": "string", "force": boolean }',
      auth: 'Requires Authorization header with admin key'
    },
    { status: 200 }
  );
}
