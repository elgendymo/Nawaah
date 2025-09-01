import { apiPost } from '@/lib/net/apiFetch.client';
import { VerifyAccessResponseSchema, VerifyAccessRequestSchema } from '@/src/contracts/access';
import { ContactUpsertResponseSchema } from '@/src/contracts/contact';
import type { VerifyAccessResponse, VerifyAccessNext } from '@/src/contracts/access';

export async function verifyAccess(code: string): Promise<VerifyAccessResponse> {
  try {
    const normalizedCode = code.trim().toLowerCase();
    return await apiPost(
      '/api/access/verify',
      { code: normalizedCode },
      VerifyAccessResponseSchema
    );
  } catch {
    return { ok: false, next: 'collect_contact', errorCode: 'server_error', traceId: '' };
  }
}

export async function saveContact(payload: {
  email?: string;
  phone?: string;
}): Promise<{ ok: boolean; next: VerifyAccessNext; errorCode?: string; traceId: string }> {
  try {
    return await apiPost(
      '/api/onboarding/contact',
      payload,
      ContactUpsertResponseSchema
    );
  } catch {
    return { ok: false, next: 'collect_contact', errorCode: 'server_error', traceId: '' };
  }
}
