import { NextResponse } from 'next/server';
import { DatabaseFactory } from '@/lib/server/database';
import { genId } from '@/lib/uuid';
import { cookies } from 'next/headers';

const bearer = (h: Headers) => {
  const v = h.get('authorization') || h.get('Authorization') || '';
  const m = v.match(/^Bearer\s+(.+)$/i);
  return m ? m[1] : null;
};

export async function GET(req: Request) {
  const traceId = genId();
  const db = DatabaseFactory.createClient();
  try {
    // 1) Prefer bearer token (code-based token), fallback to cookie
    const token = bearer(req.headers) ?? cookies().get('auth_token')?.value;
    if (!token) {
      // keep a stable 200 so UI can show friendly state
      return NextResponse.json({ ok: false, errorCode: 'unauthorized', next: 'enter_code', traceId }, { status: 200 });
    }

    // 2) Is user still active?
    const isActive = await db.isUserActive(token).catch(() => false);
    if (!isActive) {
      return NextResponse.json({ ok: false, errorCode: 'account_suspended', next: 'suspended', traceId }, { status: 200 });
    }

    // 3) Get profile status
    const userId = await db.userIdFromToken(token);
    const st = await db.getProfileStatus(userId);
    if (st.error || !st.data) {
      return NextResponse.json({ ok: false, errorCode: 'server_error', next: 'phase1', traceId }, { status: 200 });
    }

    const { hasProfile, isComplete } = st.data;
    let next: 'phase1' | 'phase2' | 'dashboard' = 'phase1';
    if (isComplete) next = 'dashboard';
    else if (hasProfile) next = 'phase2';

    return NextResponse.json({ ok: true, next, hasProfile, isComplete, traceId }, { status: 200 });
  } catch (e: any) {
    return NextResponse.json({ ok: false, errorCode: 'server_error', traceId, detail: String(e?.message || e) }, { status: 200 });
  } finally {
    await db.close();
  }
}

