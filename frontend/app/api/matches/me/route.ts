import { NextResponse } from 'next/server';
import { DatabaseFactory } from '@/lib/server/database';
import { createRequestLogger, LogUtils } from '@/lib/logging';
import { getAuthFromRequest } from '@/lib/server/auth';
import { CommonErrors, ErrorFactory, ErrorCode } from '@/lib/errors';
import { genId } from '@/lib/uuid';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: Request): Promise<Response> {
  const headersObj = Object.fromEntries(req.headers.entries());
  const traceId = LogUtils.getTraceIdFromHeaders(headersObj);
  const logger = createRequestLogger(traceId, genId(), undefined, {
    method: 'GET',
    url: '/api/matches/me',
    userAgent: LogUtils.getUserAgent(headersObj),
    ip: LogUtils.getClientIp(headersObj),
  });

  logger.info('matches.me.start');

  const auth = await getAuthFromRequest(req);
  if (!auth) {
    logger.warn('matches.me.not_authenticated');
    return NextResponse.json(
      CommonErrors.notEligible(traceId, 'contact'),
      { status: 401, headers: { 'X-Trace-Id': traceId } }
    );
  }

  // Check profile completion and community pool eligibility
  const next = !auth.progress.contact
    ? 'contact'
    : !auth.progress.phase1
    ? 'phase1'
    : !auth.progress.phase2
    ? 'phase2'
    : !auth.communityPoolId
    ? 'contact'
    : null;

  if (next) {
    logger.warn('matches.me.not_eligible', { meta: { next } });
    return NextResponse.json(
      CommonErrors.notEligible(traceId, next),
      { status: 200, headers: { 'X-Trace-Id': traceId } }
    );
  }

  const db = DatabaseFactory.createClient();
  try {
    const userId = auth.userId;
    const matchRes = await db.getMatchesForSeeker(userId);
    if (matchRes.error) {
      if (matchRes.error.message === 'account_suspended') {
        logger.warn('matches.me.suspended');
        return NextResponse.json(
          CommonErrors.accountSuspended(traceId),
          { status: 403, headers: { 'X-Trace-Id': traceId } }
        );
      }
      logger.error('matches.me.db_error', { meta: { error: matchRes.error.message } });
      return NextResponse.json(
        CommonErrors.serverError(traceId),
        { status: 500, headers: { 'X-Trace-Id': traceId } }
      );
    }

    const matches = matchRes.data || [];
    let lastRunAt: string | null = null;
    if (db.getMatchRoundInfo) {
      const roundInfo = await db.getMatchRoundInfo(userId);
      if (!roundInfo.error) {
        lastRunAt = roundInfo.data?.lastRunAt ?? null;
      }
    }

    logger.info('matches.me.retrieved', { meta: { matchCount: matches.length } });
    return NextResponse.json(
      { ok: true, matches, lastRunAt, traceId },
      { headers: { 'X-Trace-Id': traceId } }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('matches.me.error', { meta: { error: errorMessage } });
    return NextResponse.json(
      CommonErrors.serverError(traceId),
      { status: 500, headers: { 'X-Trace-Id': traceId } }
    );
  } finally {
    await db.close();
  }
}

export async function POST(): Promise<Response> {
  return NextResponse.json(
    ErrorFactory.createErrorResponse(ErrorCode.SERVER_ERROR),
    { status: 501 }
  );
}
