import { NextResponse } from 'next/server';
import { genId } from '@/lib/uuid';
import { DatabaseFactory } from '@/lib/server/database/factory';
import { ContactUpsertRequestSchema } from '@/contracts/contact';
import { log } from '@/lib/log';
import { getAuthFromRequest } from '@/lib/server/auth';
import { ErrorCode, createErrorResponse } from '@/lib/constants/errorCodes';

interface ContactSuccessResponse {
  ok: true;
  next: 'phase1';
  traceId: string;
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(req: Request): Promise<NextResponse> {
  const traceId = req?.headers?.get('x-trace-id') ?? genId();
  log.info('contact.start', { traceId });
  
  // Check authentication
  const auth = await getAuthFromRequest(req);
  if (!auth) {
    log.warn('contact.unauthorized', { traceId });
    const { response, status } = createErrorResponse(
      ErrorCode.UNAUTHORIZED,
      'You need to sign in to access this feature.',
      traceId
    );
    return NextResponse.json(response, { status });
  }
  
  // Parse and validate request body
  let payload;
  try {
    payload = ContactUpsertRequestSchema.parse(await req.json());
  } catch {
    log.warn('contact.invalid', { traceId });
    const { response, status } = createErrorResponse(
      ErrorCode.INVALID_INPUT,
      'Please check your input and try again.',
      traceId
    );
    return NextResponse.json(response, { status });
  }
  
  // Save contact information
  const db = DatabaseFactory.createClient();
  try {
    const token = `nawaah_token:${auth.userId}`;
    const result = await db.saveContactForCurrentUser({ 
      token, 
      email: payload.email, 
      phone: payload.phone 
    });
    
    // Check if save was successful
    if (result.error) {
      log.error('contact.save_failed', { traceId, meta: { error: result.error.message } });
      
      // Check for specific error cases
      if (result.error.message.includes('email') && result.error.message.includes('exists')) {
        const { response, status } = createErrorResponse(
          ErrorCode.EMAIL_ALREADY_EXISTS,
          'An account with this email already exists.',
          traceId
        );
        return NextResponse.json(response, { status });
      }
      
      // Generic server error
      const { response, status } = createErrorResponse(
        ErrorCode.CONTACT_SAVE_FAILED,
        'Failed to save contact information. Please try again.',
        traceId
      );
      return NextResponse.json(response, { status });
    }
    
    log.info('contact.saved', { traceId });
    
    // Return 201 for new contact creation, 200 for updates
    // For simplicity, we'll use 201 since this is typically the first time saving contact
    return NextResponse.json<ContactSuccessResponse>(
      { ok: true, next: 'phase1', traceId },
      { status: 201 }
    );
    
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    log.error('contact.error', { traceId, meta: { error: errorMessage } });
    const { response, status } = createErrorResponse(
      ErrorCode.SERVER_ERROR,
      'Something went wrong on our end. Please try again.',
      traceId
    );
    return NextResponse.json(response, { status });
  } finally {
    await db.close();
  }
}
