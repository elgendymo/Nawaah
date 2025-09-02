import { DatabaseFactory } from '@/lib/server/database';

type VerifyResult = {
  ok: boolean;
  next: 'collect_contact' | 'phase1' | 'phase2' | 'dashboard';
  token?: string;
  errorCode?: string;
};

export async function verifyAccessAndIssueToken(code: string): Promise<VerifyResult> {
  const db = DatabaseFactory.createClient();
  try {
    const vr = await db.verifyAccessCode(code);
    if (vr.error || !vr.data) {
      const ec = vr.error?.message === 'invalid_code' ? 'invalid_code' : 'server_error';
      return { ok: false, next: 'collect_contact', errorCode: ec };
    }
    const { next, authToken } = vr.data;
    return { ok: true, next, token: authToken };
  } catch {
    return { ok: false, next: 'collect_contact', errorCode: 'server_error' };
  } finally {
    await db.close();
  }
}
