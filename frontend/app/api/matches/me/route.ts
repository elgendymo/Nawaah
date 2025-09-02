import { NextResponse } from 'next/server';
import { DatabaseFactory } from '@/lib/server/database';
import { createRequestLogger, LogUtils } from '@/lib/logging';
import { genId } from '@/lib/uuid';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

type VerifyOk = {
    ok: true;
    next: 'collect_contact' | 'phase1' | 'phase2' | 'dashboard';
    authToken: string;
    userId: string;
    poolId?: string;
    progress: { contact: boolean; phase1: boolean; phase2: boolean };
    traceId: string;
};

type VerifyErr = {
    ok: false;
    errorCode:
        | 'invalid_input'
        | 'invalid_code'
        | 'code_already_used'
        | 'code_expired'
        | 'server_error';
    message?: string; // frontend maps this; optional here
    traceId: string;
};

function mapErrMessageToCode(msg: string): VerifyErr['errorCode'] {
    const s = (msg || '').toLowerCase();
    if (s.includes('invalid_code')) return 'invalid_code';
    if (s.includes('already_used') || s.includes('code_already_used')) return 'code_already_used';
    if (s.includes('expired')) return 'code_expired';
    if (s.includes('invalid_input')) return 'invalid_input';
    return 'server_error';
}

export async function POST(req: Request): Promise<Response> {
    const headersObj = Object.fromEntries(req.headers.entries());
    const traceId = LogUtils.getTraceIdFromHeaders(headersObj) || genId();
    const logger = createRequestLogger(traceId, genId(), undefined, {
        method: 'POST',
        url: '/api/access/verify',
        userAgent: LogUtils.getUserAgent(headersObj),
        ip: LogUtils.getClientIp(headersObj),
    });

    try {
        const body = await req.json().catch(() => ({}));
        let code = (body?.code ?? '').toString().trim();

        if (!code) {
            logger.warn('access.verify.invalid_input');
            const payload: VerifyErr = { ok: false, errorCode: 'invalid_input', traceId };
            return NextResponse.json(payload, { status: 200, headers: { 'X-Trace-Id': traceId } });
        }

        // Normalize for deterministic behavior
        code = code.toLowerCase();

        const db = DatabaseFactory.createClient();
        try {
            const res = await db.verifyAccessCode(code);

            if (res.error || !res.data) {
                const errorCode = mapErrMessageToCode(res.error?.message || 'server_error');
                logger.warn('access.verify.fail', { meta: { errorCode } });
                const payload: VerifyErr = { ok: false, errorCode, traceId };
                return NextResponse.json(payload, { status: 200, headers: { 'X-Trace-Id': traceId } });
            }

            const { next, authToken, progress, userId, poolId } = res.data;
            logger.info('access.verify.ok', { meta: { next, userId, poolId } });

            const payload: VerifyOk = {
                ok: true,
                next,
                authToken,
                progress,
                userId,
                poolId,
                traceId,
            };

            return NextResponse.json(payload, { status: 200, headers: { 'X-Trace-Id': traceId } });
        } finally {
            // Always close SQLite client; no-op on Supabase
            try {
                const db = DatabaseFactory.createClient();
                await db.close?.();
            } catch {}
        }
    } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        const errorCode = mapErrMessageToCode(msg);
        const payload: VerifyErr = { ok: false, errorCode, traceId };
        return NextResponse.json(payload, { status: 200, headers: { 'X-Trace-Id': traceId } });
    }
}

export async function GET(): Promise<Response> {
    // Not used; keep explicit and quiet.
    return NextResponse.json(
        { ok: false, errorCode: 'invalid_input', traceId: genId() },
        { status: 200 }
    );
}