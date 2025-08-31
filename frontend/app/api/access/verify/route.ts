import { NextResponse } from 'next/server';
import { genId } from '@/lib/uuid';
import { DatabaseFactory } from '@/lib/server/database/factory';
import { VerifyAccessRequestSchema, VerifyAccessResponseSchema, VerifyAccessNext } from '@/contracts/access';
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
  
  const db = DatabaseFactory.createClient();
  try {
    const result = await db.verifyAccessCode(payload.code);
    
    if (result.error) {
      logger.warn('Access code verification failed', {}, new Error(result.error.message));
      return NextResponse.json(
        CommonErrors.validationError(traceId, result.error.message),
        { status: 400, headers: { 'X-Trace-Id': traceId } }
      );
    }
    
    const out = result.data;
    const next = (out.next as VerifyAccessNext) ?? 'dashboard';
    const resBody = ErrorFactory.createSuccessResponse({ next }, next, traceId);
    
    const res = NextResponse.json(VerifyAccessResponseSchema.parse(resBody));
    res.cookies.set('auth_token', out.authToken, { httpOnly: true, sameSite: 'lax', path: '/' });
    res.headers.set('X-Trace-Id', traceId);
    
    logger.info('Access code verification successful', {
      meta: {
        next,
        codeUsed: payload.code ? 'provided' : 'missing'
      }
    });
    
    return res;
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorCode = ErrorFactory.mapLegacyErrorCode(
      (error as { code?: string })?.code || 'server_error'
    );
    const next = errorCode === ErrorCode.CODE_USED || errorCode === ErrorCode.CODE_ALREADY_USED 
      ? 'dashboard' 
      : 'collect_contact';
    
    logger.warn('Access code verification failed', {
      meta: {
        errorCode,
        next
      }
    }, error instanceof Error ? error : new Error(String(error)));
    
    const errorResponse = ErrorFactory.createErrorResponse(errorCode, traceId, undefined, next);
    return NextResponse.json(
      errorResponse,
      { 
        status: 400,
        headers: { 'X-Trace-Id': traceId }
      }
    );
  }
}
