import { apiPost, apiFetchClient } from '@/lib/net/apiFetch.client';
import { VerifyAccessResponseSchema } from '@/src/contracts/access';
import { ContactUpsertResponseSchema } from '@/src/contracts/contact';
import type { VerifyAccessResponse, VerifyAccessNext } from '@/src/contracts/access';

export async function verifyAccess(code: string): Promise<VerifyAccessResponse> {
  try {
    const normalizedCode = code.trim().toLowerCase();
    console.info('[api] verifyAccess.post');
    const result = await apiPost(
      '/api/access/verify',
      { code: normalizedCode },
      VerifyAccessResponseSchema
    );
    console.info('[api] verifyAccess.res', result);
    return result;
  } catch (e) {
    console.warn('[api] verifyAccess.error', e);
    return {
      ok: false,
      next: 'collect_contact',
      progress: { contact: false, phase1: false, phase2: false },
      userId: '',
      errorCode: 'server_error',
      traceId: ''
    };
  }
}

export async function getProfileStatus() {
  try {
    console.info('[api] status.get');
    const res = await apiFetchClient('/api/profile/status', { method: 'GET' });
    const json = await res.json();
    console.info('[api] status.res', json);
    return json;
  } catch (e) {
    console.warn('[api] status.error', e);
    return { ok: false, errorCode: 'server_error' };
  }
}

export async function saveContact(payload: {
  email: string;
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
