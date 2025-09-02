import { NextResponse } from 'next/server';
import { genId } from '@/lib/uuid';
import { VerifyAccessRequestSchema, VerifyAccessResponseSchema, VerifyAccessNext } from '@/contracts/access';
import { DatabaseFactory } from '@/lib/server/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(req: Request) {
  const traceId = genId();
  let payload: { code: string };
  try {
    payload = VerifyAccessRequestSchema.parse(await req.json());
  } catch {
    return NextResponse.json(
      { ok: false, next: 'collect_contact', errorCode: 'invalid_code', traceId },
      { status: 400 }
    );
  }

  const db = DatabaseFactory.createClient();
  try {
    const vr = await db.verifyAccessCode(payload.code);
    if (vr.error || !vr.data) {
      const ec = vr.error?.message === 'invalid_code' ? 'invalid_code' : 'server_error';
      const status = ec === 'invalid_code' ? 400 : 500;
      return NextResponse.json(
        { ok: false, next: 'collect_contact', errorCode: ec, traceId },
        { status }
      );
    }

    const { next, authToken } = vr.data;
    const userId = await db.userIdFromToken(authToken);
    const progress = {
      contact: next !== 'collect_contact',
      phase1: next === 'phase2' || next === 'dashboard',
      phase2: next === 'dashboard',
    };

    const resBody = VerifyAccessResponseSchema.parse({
      ok: true,
      next: next as VerifyAccessNext,
      progress,
      userId,
      authToken,
      traceId,
    });

    return NextResponse.json(resBody, { status: 200 });
  } catch (e) {
    return NextResponse.json(
      { ok: false, next: 'collect_contact', errorCode: 'server_error', traceId },
      { status: 500 }
    );
  } finally {
    await db.close();
  }
}

