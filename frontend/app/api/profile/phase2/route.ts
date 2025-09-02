import { NextResponse } from 'next/server';
import { genId } from '@/lib/uuid';
import { DatabaseFactory } from '@/lib/server/database/factory';
import { Phase2ProfileRequestSchema } from '@/contracts/profile';
import { log } from '@/lib/log';
import { getAuthFromRequest } from '@/lib/server/auth';

interface Phase2ErrorResponse {
    ok: false;
    next: 'phase2';
    errorCode: string;
    traceId: string;
}

interface Phase2SuccessResponse {
    ok: true;
    next: 'dashboard';
    message: string;
    profile: any;
    traceId: string;
}

export type Phase2Response = Phase2ErrorResponse | Phase2SuccessResponse;

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(): Promise<Response> {
    return NextResponse.json(
        { ok: false, next: 'phase2', errorCode: 'not_implemented', traceId: genId() },
        { status: 501 }
    );
}

export async function POST(req: Request): Promise<Response> {
    const traceId = req.headers.get('x-trace-id') ?? genId();
    log.info('phase2.start', { traceId });

    const auth = await getAuthFromRequest(req);
    if (!auth) {
        log.warn('phase2.unauthorized', { traceId });
        return NextResponse.json<Phase2ErrorResponse>(
            { ok: false, next: 'phase2', errorCode: 'unauthorized', traceId },
            { status: 401, headers: { 'X-Trace-Id': traceId } }
        );
    }

    let payload;
    try {
        payload = Phase2ProfileRequestSchema.parse(await req.json());
    } catch (err) {
        log.warn('phase2.invalid_input', { traceId });
        return NextResponse.json<Phase2ErrorResponse>(
            { ok: false, next: 'phase2', errorCode: 'invalid_input', traceId },
            { status: 400, headers: { 'X-Trace-Id': traceId } }
        );
    }

    const db = DatabaseFactory.createClient();
    try {
        const result = await db.upsertProfilePhase2(auth.userId, {
            deenRank: payload.deenRank,
            familyRank: payload.familyRank,
            careerRank: payload.careerRank,
            financialStabilityRank: payload.financialStabilityRank,
            lifestyleRank: payload.lifestyleRank,
        });

        if (result.error) {
            log.error('phase2.db_error', { traceId, meta: { error: result.error } });
            return NextResponse.json<Phase2ErrorResponse>(
                { ok: false, next: 'phase2', errorCode: 'server_error', traceId },
                { status: 500, headers: { 'X-Trace-Id': traceId } }
            );
        }

        log.info('phase2.saved', { traceId });
        return NextResponse.json<Phase2SuccessResponse>(
            {
                ok: true,
                next: 'dashboard',
                message: 'Profile completed successfully! Welcome to your dashboard.',
                profile: result.data ?? null,
                traceId,
            },
            { status: 200, headers: { 'X-Trace-Id': traceId } }
        );
    } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : 'Unknown error';
        log.error('phase2.unexpected', { traceId, meta: { error: errorMessage } });
        return NextResponse.json<Phase2ErrorResponse>(
            { ok: false, next: 'phase2', errorCode: 'server_error', traceId },
            { status: 500, headers: { 'X-Trace-Id': traceId } }
        );
    } finally {
        await db.close();
    }
}