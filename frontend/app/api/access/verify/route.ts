import { NextResponse } from 'next/server';
import { genId } from '@/lib/uuid';
import { VerifyAccessRequestSchema, VerifyAccessResponseSchema, VerifyAccessNext } from '@/contracts/access';
import { getUserByAccessCode } from '@/lib/server/auth';
import { createRequestLogger, LogUtils } from '@/lib/logging';
import { ErrorFactory, ErrorCode, CommonErrors } from '@/lib/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(req: Request) {
  const traceId = LogUtils.getTraceIdFromHeaders(
    Object.fromEntries(req.headers.entries())
  );
  const logger = createRequestLogger(traceId, genId(), undefined, {
    method: 'POST',
    url: '/api/access/verify',
    userAgent: LogUtils.getUserAgent(Object.fromEntries(req.headers.entries())),
    ip: LogUtils.getClientIp(Object.fromEntries(req.headers.entries())),
  });

  logger.info('Access code verification started');
  
  let payload;
  try {
    payload = VerifyAccessRequestSchema.parse(await req.json());
  } catch (error) {
    logger.warn('Invalid request payload', {}, error as Error);
    return NextResponse.json(
      CommonErrors.validationError(traceId, 'Invalid access code format'),
      { status: 400, headers: { 'X-Trace-Id': traceId } }
    );
  }
  
  try {
    const auth = await getUserByAccessCode(payload.code);
    if (!auth) {
      logger.warn('Access code verification failed', {}, new Error('invalid_code'));
      return NextResponse.json(
        CommonErrors.validationError(traceId, 'invalid_code'),
        { status: 400, headers: { 'X-Trace-Id': traceId } }
      );
    }

    const { progress, userId, communityPoolId } = auth;
    let next: VerifyAccessNext = 'dashboard';
    if (!progress.contact) next = 'collect_contact';
    else if (!progress.phase1) next = 'phase1';
    else if (!progress.phase2) next = 'phase2';

    const resBody = VerifyAccessResponseSchema.parse({
      ok: true,
      next,
      progress,
      userId,
      poolId: communityPoolId ?? undefined,
      traceId,
    });

    const res = NextResponse.json(resBody);
    res.headers.set('X-Trace-Id', traceId);
    res.cookies.set('access_code', payload.code, { path: '/', httpOnly: true });

    logger.info('Access code verification successful', {
      meta: {
        next,
        codeUsed: payload.code ? 'provided' : 'missing'
      }
    });

    return res;
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.warn('Access code verification failed', { meta: { error: errorMessage } });
    const errorResponse = ErrorFactory.createErrorResponse(ErrorCode.SERVER_ERROR, traceId, undefined, 'collect_contact');
    return NextResponse.json(errorResponse, { status: 500, headers: { 'X-Trace-Id': traceId } });
  }
}
