import { NextResponse } from 'next/server';
import { genId } from '@/lib/uuid';
import { DatabaseFactory } from '@/lib/server/database/factory';
import { Phase1ProfileRequestSchema } from '@/contracts/profile';
import { log } from '@/lib/log';
import { getAuthFromRequest } from '@/lib/server/auth';
import { mapProfilePhase1Enums, validateEnumMappings } from '@/lib/server/enumMapper';

// Unified response contracts (match frontend expectations)
type Phase1SuccessResponse = {
    ok: true;
    next: 'phase2';
    message: string;
    profile: any;
    traceId: string;
};

type Phase1ErrorResponse = {
    errorCode: string;          // use your ErrorCode enum values: 'invalid_input' | 'unauthorized' | ...
    message: string;
    traceId: string;
};

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(): Promise<Response> {
    const traceId = genId();
    return NextResponse.json<Phase1ErrorResponse>(
        { errorCode: 'not_implemented', message: 'Not implemented', traceId },
        { status: 501, headers: { 'X-Trace-Id': traceId } }
    );
}

export async function POST(req: Request): Promise<Response> {
    const traceId = req.headers.get('x-trace-id') ?? genId();
    log.info('phase1.start', { traceId });

    // Auth
    const auth = await getAuthFromRequest(req);
    if (!auth) {
        return NextResponse.json<Phase1ErrorResponse>(
            { errorCode: 'unauthorized', message: 'Unauthorized', traceId },
            { status: 401, headers: { 'X-Trace-Id': traceId } }
        );
    }

    // Parse JSON
    let payloadUnknown: unknown;
    try {
        payloadUnknown = await req.json();
    } catch {
        return NextResponse.json<Phase1ErrorResponse>(
            { errorCode: 'invalid_json', message: 'Invalid JSON body', traceId },
            { status: 400, headers: { 'X-Trace-Id': traceId } }
        );
    }

    // Validate request
    const parsed = Phase1ProfileRequestSchema.safeParse(payloadUnknown);
    if (!parsed.success) {
        log.warn('phase1.invalid_input', { traceId, meta: { issues: parsed.error.issues } });
        return NextResponse.json<Phase1ErrorResponse>(
            { errorCode: 'invalid_input', message: 'Please check your input and try again.', traceId },
            { status: 400, headers: { 'X-Trace-Id': traceId } }
        );
    }
    const body = parsed.data;

    // Validate enum mappings before proceeding
    const enumValidation = validateEnumMappings(body);
    if (!enumValidation.valid) {
        log.warn('phase1.invalid_enum_values', { traceId, meta: { errors: enumValidation.errors } });
        return NextResponse.json<Phase1ErrorResponse>(
            { errorCode: 'invalid_input', message: 'Invalid values provided. Please check your selections.', traceId },
            { status: 400, headers: { 'X-Trace-Id': traceId } }
        );
    }

    // Map client enum values to database enum values
    let mappedBody;
    try {
        mappedBody = mapProfilePhase1Enums(body);
        log.info('phase1.enum_mapping_success', { traceId });
    } catch (error) {
        log.error('phase1.enum_mapping_failed', { traceId, meta: { error: (error as Error).message } });
        return NextResponse.json<Phase1ErrorResponse>(
            { errorCode: 'invalid_input', message: 'Invalid enum values provided.', traceId },
            { status: 400, headers: { 'X-Trace-Id': traceId } }
        );
    }

    // DB
    const db = DatabaseFactory.createClient();
    try {
        const userId = auth.userId;
        const result = await db.upsertProfilePhase1(userId, mappedBody);

        if (result.error) {
            log.error('phase1.db_error', {
                traceId,
                meta: { message: result.error.message }
            });
            return NextResponse.json<Phase1ErrorResponse>(
                { errorCode: 'server_error', message: 'Something went wrong on our end. Please try again.', traceId },
                { status: 500, headers: { 'X-Trace-Id': traceId } }
            );
        }

        // ✅ SUCCESS: return the full shape the client Zod schema expects
        const success: Phase1SuccessResponse = {
            ok: true,
            next: 'phase2',
            message: 'Phase 1 profile saved successfully',
            profile: result.data,
            traceId
        };

        // 201 on first create, 200 on update (either is fine for the client)
        return NextResponse.json(success, {
            status: 201,
            headers: { 'X-Trace-Id': traceId }
        });
    } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        log.error('phase1.exception', { traceId, meta: { message: msg } });
        return NextResponse.json<Phase1ErrorResponse>(
            { errorCode: 'server_error', message: 'Something went wrong on our end. Please try again.', traceId },
            { status: 500, headers: { 'X-Trace-Id': traceId } }
        );
    } finally {
        await db.close();
    }
}