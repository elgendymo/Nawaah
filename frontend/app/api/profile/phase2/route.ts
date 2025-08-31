import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { genId } from '@/lib/uuid';
import { ProductionDatabaseClient } from '@/lib/server/database/production';
import { Phase2ProfileRequestSchema, Phase2ProfileResponseSchema } from '@/contracts/profile';
import { log } from '@/lib/log';

interface Phase2Response {
  ok: boolean;
  next: string;
  errorCode?: string;
  traceId: string;
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: Request): Promise<Response> {
  return NextResponse.json({ error: 'Not implemented' }, { status: 501 });
}

export async function POST(req: Request): Promise<NextResponse<Phase2Response>> {
  const traceId = req?.headers?.get('x-trace-id') ?? genId();
  log.info('phase2.start', { traceId });
  
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  if (!token) {
    log.warn('phase2.unauthorized', { traceId });
    return NextResponse.json<Phase2Response>(
      { ok: false, next: 'phase2', errorCode: 'unauthorized', traceId },
      { status: 401 }
    );
  }

  let payload;
  try {
    payload = Phase2ProfileRequestSchema.parse(await req.json());
  } catch (error) {
    log.warn('phase2.invalid', { traceId });
    return NextResponse.json<Phase2Response>(
      { ok: false, next: 'phase2', errorCode: 'invalid_input', traceId },
      { status: 400 }
    );
  }

  const db = new ProductionDatabaseClient();
  try {
    await db.savePhase2Profile({ 
      token, 
      deenRank: payload.deenRank,
      familyRank: payload.familyRank,
      careerRank: payload.careerRank,
      financialStabilityRank: payload.financialStabilityRank,
      lifestyleRank: payload.lifestyleRank
    });
    
    log.info('phase2.saved', { traceId });
    const response = Phase2ProfileResponseSchema.parse({ ok: true, next: 'dashboard', traceId });
    return NextResponse.json<Phase2Response>(response);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    log.error('phase2.error', { traceId, meta: { error: errorMessage } });
    return NextResponse.json<Phase2Response>(
      { ok: false, next: 'phase2', errorCode: 'server_error', traceId },
      { status: 500 }
    );
  }
}
