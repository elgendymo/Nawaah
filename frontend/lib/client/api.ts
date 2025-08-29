import { apiFetchClient } from '@/lib/net/apiFetch.client';
import { json } from '@/lib/net/apiFetch.helpers';
import { VerifyAccessResult, VerifyAccessNext } from '@/lib/api/types';

export async function verifyAccess(code: string): Promise<VerifyAccessResult> {
  try {
    const normalizedCode = code.trim().toLowerCase();
    const res = await apiFetchClient('/api/access/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ code: normalizedCode }),
    });
    return await json<VerifyAccessResult>(res);
  } catch {
    return { ok: false, next: 'collect_contact', errorCode: 'network_error' };
  }
}

export async function saveContact(payload: {
  email: string;
  phone?: string;
}): Promise<{ ok: boolean; next: VerifyAccessNext; errorCode?: string }> {
  try {
    const res = await apiFetchClient('/api/onboarding/contact', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return await json<{ ok: boolean; next: VerifyAccessNext; errorCode?: string }>(res);
  } catch {
    return { ok: false, next: 'collect_contact', errorCode: 'network_error' };
  }
}
