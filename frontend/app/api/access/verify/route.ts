import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { ProductionDatabaseClient } from '@/lib/server/database/production';
import { VerifyAccessRequestSchema, VerifyAccessResponseSchema, VerifyAccessNext } from '@/contracts/access';
import { log } from '@/lib/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(req: Request) {
  const traceId = req.headers.get('x-trace-id') ?? randomUUID();
  log.info('verify.start', { traceId });
  let payload;
  try {
    payload = VerifyAccessRequestSchema.parse(await req.json());
  } catch {
    log.warn('verify.denied', { traceId, meta: { reason: 'invalid_payload' } });
    return NextResponse.json(
      { ok: false, next: 'collect_contact', errorCode: 'invalid_code', traceId },
      { status: 400 }
    );
  }
  const db = new ProductionDatabaseClient();
  try {
    const out = await db.verifyAccessCode(payload.code);
    const next = (out.next as VerifyAccessNext) ?? 'dashboard';
    const resBody = { ok: true, next, traceId };
    const res = NextResponse.json(VerifyAccessResponseSchema.parse(resBody));
    res.cookies.set('auth_token', out.authToken, { httpOnly: true, sameSite: 'lax', path: '/' });
    log.info('verify.ok', { traceId });
    return res;
  } catch (e: any) {
    const codeName = e?.code || 'server_error';
    const next = codeName === 'code_used' || codeName === 'code_already_used' ? 'dashboard' : 'collect_contact';
    log.warn('verify.denied', { traceId, meta: { errorCode: codeName } });
    return NextResponse.json(
      { ok: false, next, errorCode: codeName, traceId },
      { status: 400 }
    );
  }
}
