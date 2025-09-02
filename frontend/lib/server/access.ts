import { DatabaseFactory } from '@/lib/server/database';
import crypto from 'crypto';

type VerifyResult = {
  ok: boolean;
  next: 'collect_contact' | 'phase1' | 'phase2' | 'dashboard';
  token?: string;
  progress: { contact: boolean; phase1: boolean; phase2: boolean };
  userId: string;
  poolId?: string;
  errorCode?: string;
  traceId: string;
};

export async function verifyAccessAndIssueToken(code: string): Promise<VerifyResult> {
  const db = DatabaseFactory.createClient();
  try {
    const vr = await db.verifyAccessCode(code);
    if (vr.error || !vr.data) {
      const ec = vr.error?.message === 'invalid_code' ? 'invalid_code' : 'server_error';
      return {
        ok: false,
        next: 'collect_contact',
        progress: { contact: false, phase1: false, phase2: false },
        userId: '',
        errorCode: ec,
        traceId: crypto.randomUUID(),
      };
    }
    const { next, authToken, progress, userId, poolId } = vr.data;
    return { ok: true, next, token: authToken, progress, userId, poolId, traceId: crypto.randomUUID() };
  } catch {
    return {
      ok: false,
      next: 'collect_contact',
      progress: { contact: false, phase1: false, phase2: false },
      userId: '',
      errorCode: 'server_error',
      traceId: crypto.randomUUID(),
    };
  } finally {
    await db.close();
  }
}
