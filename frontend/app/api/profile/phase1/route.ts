import { NextResponse } from 'next/server';
import { genId } from '@/lib/uuid';
import { DatabaseFactory } from '@/lib/server/database/factory';
import { Phase1ProfileRequestSchema } from '@/contracts/profile';
import { log } from '@/lib/log';
import { getAuthFromRequest } from '@/lib/server/auth';

interface Phase1ErrorResponse {
    ok: false;
    next: 'phase1';
    errorCode: string;
    traceId: string;
}

interface Phase1SuccessResponse {
    ok: true;
    next: 'phase2';
    message: string;
    profile: any;
    traceId: string;
}

export type Phase1Response = Phase1ErrorResponse | Phase1SuccessResponse;

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(): Promise<Response> {
    const traceId = genId();
    return NextResponse.json<Phase1ErrorResponse>(
        { ok: false, next: 'phase1', errorCode: 'not_implemented', traceId },
        { status: 501, headers: { 'X-Trace-Id': traceId } }
    );
}

export async function POST(req: Request): Promise<Response> {
    const traceId = req.headers.get('x-trace-id') ?? genId();
    log.info('phase1.start', { traceId });

    const auth = await getAuthFromRequest(req);
    if (!auth) {
        log.warn('phase1.unauthorized', { traceId });
        return NextResponse.json<Phase1Response>(
            { ok: false, next: 'phase1', errorCode: 'unauthorized', traceId },
            { status: 401, headers: { 'X-Trace-Id': traceId } }
        );
    }

    let payload: unknown;
    try {
        payload = await req.json();
    } catch {
        log.warn('phase1.invalid_json', { traceId });
        return NextResponse.json<Phase1Response>(
            { ok: false, next: 'phase1', errorCode: 'invalid_json', traceId },
            { status: 400, headers: { 'X-Trace-Id': traceId } }
        );
    }

    const parsed = Phase1ProfileRequestSchema.safeParse(payload);
    if (!parsed.success) {
        // Put Zod issues inside meta to satisfy LogContext
        log.warn('phase1.invalid_input', { traceId, meta: { issues: parsed.error.issues } });
        return NextResponse.json<Phase1Response>(
            { ok: false, next: 'phase1', errorCode: 'invalid_input', traceId },
            { status: 400, headers: { 'X-Trace-Id': traceId } }
        );
    }

    const body = parsed.data;
    const db = DatabaseFactory.createClient();

    try {
        const userId = auth.userId;

        // Don’t log the entire body (PII); log field names only
        log.info('phase1.upsert_attempt', {
            traceId,
            meta: { userId, fields: Object.keys(body as Record<string, unknown>) }
        });

        const result = await db.upsertProfilePhase1(userId, body);

        if (result.error) {
            // Nest DB error detail under meta to satisfy typing
            log.error('phase1.db_error', {
                traceId,
                meta: {
                    message: result.error.message,
                    details: (result.error as any)?.details,
                    hint: (result.error as any)?.hint
                }
            });
            return NextResponse.json<Phase1Response>(
                { ok: false, next: 'phase1', errorCode: 'server_error', traceId },
                { status: 500, headers: { 'X-Trace-Id': traceId } }
            );
        }

        log.info('phase1.saved', { traceId, meta: { userId } });

        return NextResponse.json<Phase1Response>(
            {
                ok: true,
                next: 'phase2',
                message: 'Phase 1 profile saved successfully',
                profile: result.data,
                traceId
            },
            { status: 200, headers: { 'X-Trace-Id': traceId } }
        );
    } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        log.error('phase1.exception', { traceId, meta: { error: msg } });
        return NextResponse.json<Phase1Response>(
            { ok: false, next: 'phase1', errorCode: 'server_error', traceId },
            { status: 500, headers: { 'X-Trace-Id': traceId } }
        );
    } finally {
        await db.close();
    }
}