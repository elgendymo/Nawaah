import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { genId } from '@/lib/uuid';
import { ProductionDatabaseClient } from '@/lib/server/database/production';
import { Phase1ProfileRequestSchema, Phase1ProfileResponseSchema } from '@/contracts/profile';
import { log } from '@/lib/log';

interface Phase1Response {
  ok: boolean;
  next: string;
  errorCode?: string;
  traceId: string;
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(): Promise<Response> {
  return NextResponse.json({ error: 'Not implemented' }, { status: 501 });
}

export async function POST(req: Request): Promise<NextResponse> {
  const traceId = req?.headers?.get('x-trace-id') ?? genId();
  log.info('phase1.start', { traceId });
  
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  if (!token) {
    log.warn('phase1.unauthorized', { traceId });
    return NextResponse.json<Phase1Response>(
      { ok: false, next: 'phase1', errorCode: 'unauthorized', traceId },
      { status: 401 }
    );
  }

  let payload;
  try {
    payload = Phase1ProfileRequestSchema.parse(await req.json());
  } catch (error) {
    log.warn('phase1.invalid', { traceId });
    return NextResponse.json<Phase1Response>(
      { ok: false, next: 'phase1', errorCode: 'invalid_input', traceId },
      { status: 400 }
    );
  }

  const db = new ProductionDatabaseClient();
  try {
    const userId = await db.userIdFromToken(token);
    log.info('phase1.user_extracted', { traceId, meta: { userId, tokenPrefix: token?.substring(0, 20) + '...' } });
    
    const result = await db.upsertProfilePhase1(userId, {
      firstName: payload.firstName,
      lastName: payload.lastName,
      age: payload.age,
      city: payload.city,
      gender: payload.gender,
      bio: payload.bio,
      willingToRelocate: payload.willingToRelocate,
      prayerFrequency: payload.prayerFrequency,
      hijabView: payload.hijabView,
      educationLevel: payload.educationLevel,
      smokingView: payload.smokingView,
      hasChildren: payload.hasChildren,
      wantsChildren: payload.wantsChildren
    });
    
    if (result.error) {
      log.error('phase1.db_error', { traceId, meta: { error: result.error } });
      return NextResponse.json<Phase1Response>(
        { ok: false, next: 'phase1', errorCode: 'server_error', traceId },
        { status: 500 }
      );
    }
    
    log.info('phase1.saved', { traceId });
    return NextResponse.json(Phase1ProfileResponseSchema.parse({
      message: 'Phase 1 profile saved successfully',
      profile: result.data
    }), {
      status: 200,
      headers: { 'X-Trace-Id': traceId }
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    log.error('phase1.error', { traceId, meta: { error: errorMessage } });
    return NextResponse.json<Phase1Response>(
      { ok: false, next: 'phase1', errorCode: 'server_error', traceId },
      { status: 500 }
    );
  }
}
