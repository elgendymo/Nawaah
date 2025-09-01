import { NextResponse } from 'next/server';
import { genId } from '@/lib/uuid';
import { DatabaseFactory } from '@/lib/server/database/factory';
import { ContactUpsertRequestSchema, ContactUpsertResponseSchema } from '@/contracts/contact';
import { log } from '@/lib/log';
import { getAuthFromRequest } from '@/lib/server/auth';

interface ContactResponse {
  ok: boolean;
  next: string;
  errorCode?: string;
  traceId: string;
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(req: Request): Promise<NextResponse<ContactResponse>> {
  const traceId = req?.headers?.get('x-trace-id') ?? genId();
  log.info('contact.start', { traceId });
  const auth = await getAuthFromRequest(req);
  if (!auth) {
    log.warn('contact.unauthorized', { traceId });
    return NextResponse.json<ContactResponse>(
      { ok: false, next: 'collect_contact', errorCode: 'unauthorized', traceId },
      { status: 401 }
    );
  }
  let payload;
  try {
    payload = ContactUpsertRequestSchema.parse(await req.json());
  } catch {
    log.warn('contact.invalid', { traceId });
    return NextResponse.json<ContactResponse>(
      { ok: false, next: 'collect_contact', errorCode: 'invalid_input', traceId },
      { status: 400 }
    );
  }
  const db = DatabaseFactory.createClient();
  try {
    const token = `nawaah_token:${auth.userId}`;
    await db.saveContactForCurrentUser({ token, email: payload.email, phone: payload.phone });
    log.info('contact.saved', { traceId });
    const response = ContactUpsertResponseSchema.parse({ ok: true, next: 'phase1', traceId });
    return NextResponse.json<ContactResponse>(response);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    log.error('contact.error', { traceId, meta: { error: errorMessage } });
    return NextResponse.json<ContactResponse>(
      { ok: false, next: 'collect_contact', errorCode: 'server_error', traceId },
      { status: 500 }
    );
  }
}
