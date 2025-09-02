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
        return NextResponse.json<Phase1ErrorResponse>(
            { ok: false, next: 'phase1', errorCode: 'unauthorized', traceId },
            { status: 401, headers: { 'X-Trace-Id': traceId } }
        );
    }

    // Validate payload
    let payload: unknown;
    try {
        payload = await req.json();
    } catch {
        log.warn('phase1.invalid_json', { traceId });
        return NextResponse.json<Phase1ErrorResponse>(
            { ok: false, next: 'phase1', errorCode: 'invalid_input', traceId },
            { status: 400, headers: { 'X-Trace-Id': traceId } }
        );
    }

    const parsed = Phase1ProfileRequestSchema.safeParse(payload);
    if (!parsed.success) {
        log.warn('phase1.invalid_input', { traceId, meta: { issues: parsed.error.issues } });
        return NextResponse.json<Phase1ErrorResponse>(
            { ok: false, next: 'phase1', errorCode: 'invalid_input', traceId },
            { status: 400, headers: { 'X-Trace-Id': traceId } }
        );
    }
    const body = parsed.data;

    const db = DatabaseFactory.createClient();
    try {
        const userId = auth.userId;
        log.info('phase1.user_extracted', { traceId, meta: { userId } });

        const result = await db.upsertProfilePhase1(userId, {
            firstName: body.firstName,
            lastName: body.lastName,
            age: body.age,
            city: body.city,
            gender: body.gender,
            bio: body.bio,
            willingToRelocate: body.willingToRelocate,
            prayerFrequency: body.prayerFrequency,
            hijabView: body.hijabView,
            educationLevel: body.educationLevel,
            smokingView: body.smokingView,
            hasChildren: body.hasChildren,
            wantsChildren: body.wantsChildren,
        });

        if (result.error) {
            log.error('phase1.db_error', { traceId, meta: { error: result.error } });
            return NextResponse.json<Phase1ErrorResponse>(
                { ok: false, next: 'phase1', errorCode: 'server_error', traceId },
                { status: 500, headers: { 'X-Trace-Id': traceId } }
            );
        }

        log.info('phase1.saved', { traceId });
        return NextResponse.json<Phase1SuccessResponse>(
            {
                ok: true,
                next: 'phase2',
                message: 'Phase 1 profile saved successfully.',
                profile: result.data ?? null,
                traceId,
            },
            { status: 200, headers: { 'X-Trace-Id': traceId } }
        );
    } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error';
        log.error('phase1.unexpected', { traceId, meta: { error: msg } });
        return NextResponse.json<Phase1ErrorResponse>(
            { ok: false, next: 'phase1', errorCode: 'server_error', traceId },
            { status: 500, headers: { 'X-Trace-Id': traceId } }
        );
    } finally {
        await db.close();
    }
}