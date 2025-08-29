import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { randomUUID } from 'crypto';
import { ProductionDatabaseClient } from '@/lib/server/database/production';
import { ContactUpsertRequestSchema, ContactUpsertResponseSchema } from '@/contracts/contact';
import { log } from '@/lib/log';
import { Result } from '@/types/api';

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
  const traceId = req?.headers?.get('x-trace-id') ?? randomUUID();
  log.info('contact.start', { traceId });
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  if (!token) {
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
  const db = new ProductionDatabaseClient();
  try {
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
