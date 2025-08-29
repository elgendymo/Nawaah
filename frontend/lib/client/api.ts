import { clientApiFetch } from '@/lib/net/apiFetch';
import { VerifyAccessResult, VerifyAccessNext } from '@/lib/api/types';

export async function verifyAccess(code: string): Promise<VerifyAccessResult> {
  try {
    const res = await clientApiFetch('/api/access/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ code }),
    });
    return (await res.json()) as VerifyAccessResult;
  } catch {
    return { ok: false, next: 'enter_email', errorCode: 'network_error' };
  }
}

export async function saveContact(payload: {
  email: string;
  phone?: string;
}): Promise<{ ok: boolean; next: VerifyAccessNext; errorCode?: string }> {
  try {
    const res = await clientApiFetch('/api/onboarding/contact', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as { ok: boolean; next: VerifyAccessNext; errorCode?: string };
  } catch {
    return { ok: false, next: 'collect_contact', errorCode: 'network_error' };
  }
}
