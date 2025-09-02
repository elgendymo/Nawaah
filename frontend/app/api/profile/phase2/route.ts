import { NextResponse } from 'next/server';
import { genId } from '@/lib/uuid';
import { DatabaseFactory } from '@/lib/server/database/factory';
import { Phase2ProfileRequestSchema, Phase2ProfileResponseSchema } from '@/contracts/profile';
import { log } from '@/lib/log';
import { getAuthFromRequest } from '@/lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(): Promise<Response> {
    const traceId = genId();
    return NextResponse.json({ error: 'Not implemented' }, { status: 501, headers: { 'X-Trace-Id': traceId } });
}

export async function POST(req: Request): Promise<Response> {
    const traceId = req.headers.get('x-trace-id') ?? genId();
    log.info('phase2.start', { traceId });

    const auth = await getAuthFromRequest(req);
    if (!auth) {
        log.warn('phase2.unauthorized', { traceId });
        return NextResponse.json(
            { ok: false, next: 'phase2', errorCode: 'unauthorized', traceId },
            { status: 401, headers: { 'X-Trace-Id': traceId } }
        );
    }

    let payload: unknown;
    try {
        payload = await req.json();
    } catch {
        log.warn('phase2.invalid_json', { traceId });
        return NextResponse.json(
            { ok: false, next: 'phase2', errorCode: 'invalid_json', traceId },
            { status: 400, headers: { 'X-Trace-Id': traceId } }
        );
    }

    const parsed = Phase2ProfileRequestSchema.safeParse(payload);
    if (!parsed.success) {
        log.warn('phase2.invalid_input', { traceId, meta: { issues: parsed.error.issues } });
        return NextResponse.json(
            { ok: false, next: 'phase2', errorCode: 'invalid_input', traceId },
            { status: 400, headers: { 'X-Trace-Id': traceId } }
        );
    }

    const db = DatabaseFactory.createClient();
    try {
        const result = await db.upsertProfilePhase2(auth.userId, parsed.data);
        if (result.error) {
            log.error('phase2.db_error', { traceId, meta: { error: result.error?.message } });
            return NextResponse.json(
                { ok: false, next: 'phase2', errorCode: 'server_error', traceId },
                { status: 500, headers: { 'X-Trace-Id': traceId } }
            );
        }

        log.info('phase2.saved', { traceId });

        // Return ONLY what the client/schema expects
        const success = Phase2ProfileResponseSchema.parse({
            message: 'Profile completed successfully! Welcome to your dashboard.',
            profile: result.data ?? null,
        });

        return NextResponse.json(success, { status: 200, headers: { 'X-Trace-Id': traceId } });
    } catch (err) {
        log.error('phase2.exception', { traceId });
        return NextResponse.json(
            { ok: false, next: 'phase2', errorCode: 'server_error', traceId },
            { status: 500, headers: { 'X-Trace-Id': traceId } }
        );
    } finally {
        await db.close();
    }
}