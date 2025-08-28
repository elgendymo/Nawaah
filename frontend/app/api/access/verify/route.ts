import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { db } from '@/lib/server/database';
import { envConfig } from '@/lib/server/envConfig';
import { secureLog } from '@/lib/server/sanitizeLog';

export async function POST(req: NextRequest) {
  const requestId = randomUUID();
  let branch = 'unknown';

  try {
    const body = await req.json();
    const rawCode = String(body.code || '');
    const normalized = rawCode.trim().toLowerCase();
    const email = typeof body.email === 'string' ? body.email.toLowerCase().trim() : '';

    secureLog.info('access.verify.start', { requestId, code: normalized });

    const { data: row } = await db.getAccessCode(normalized);
    if (!row) {
      secureLog.warn('access.verify.invalid', { requestId, code: normalized });
      return NextResponse.json({ code: 'invalid_code' }, { status: 400 });
    }

    // Check for existing session via Supabase cookie
    const accessToken = req.cookies.get('sb-access-token')?.value;
    let sessionUser: { id: string; email?: string } | null = null;
    if (accessToken) {
      const cfg = envConfig();
      if (cfg.supabaseUrl && cfg.serviceKey) {
        const supabase = createClient(cfg.supabaseUrl, cfg.serviceKey, {
          auth: { persistSession: false },
          global: { headers: { Authorization: `Bearer ${accessToken}` } },
        });
        const { data } = await supabase.auth.getUser();
        if (data.user) sessionUser = { id: data.user.id, email: data.user.email || undefined };
      }
    }

    if (row.isUsed) {
      if (sessionUser) {
        branch = 'resume_with_session';
        await db.upsertUserOnAuth(sessionUser.id, sessionUser.email || '', row.communityPoolId || undefined);
        await db.ensureProfileExists(sessionUser.id);
        secureLog.info('access.verify.success', { requestId, code: normalized, branch, success: true });
        return NextResponse.json({ ok: true, resume: true, communityPoolId: row.communityPoolId });
      }

      // No session, need email
      if (!email) {
        branch = 'resume_email';
        secureLog.info('access.verify.need_email', { requestId, code: normalized, branch });
        return NextResponse.json({ ok: false, next: 'enter_email' });
      }

      const cfg = envConfig();
      if (!cfg.supabaseUrl || !cfg.serviceKey) {
        secureLog.error('access.verify.config_missing', { requestId, branch });
        return NextResponse.json({ ok: false }, { status: 500 });
      }
      const supabaseAdmin = createClient(cfg.supabaseUrl, cfg.serviceKey);
      const redirectTo = `${req.nextUrl.origin}/api/auth/callback?pool=${row.communityPoolId}`;
      const { error } = await supabaseAdmin.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: redirectTo },
      });
      if (error) {
        secureLog.error('access.verify.magiclink_failed', { requestId, code: normalized, branch, err: error.message });
        return NextResponse.json({ ok: false }, { status: 500 });
      }
      secureLog.info('access.verify.magiclink_sent', { requestId, code: normalized, branch, success: true });
      return NextResponse.json({ ok: true, next: 'check_email' });
    }

    // First-time join, require email
    if (!email) {
      branch = 'first_time';
      secureLog.info('access.verify.need_email', { requestId, code: normalized, branch });
      return NextResponse.json({ ok: false, next: 'enter_email' });
    }

    const cfg = envConfig();
    if (!cfg.supabaseUrl || !cfg.serviceKey) {
      secureLog.error('access.verify.config_missing', { requestId, branch });
      return NextResponse.json({ ok: false }, { status: 500 });
    }
    const supabaseAdmin = createClient(cfg.supabaseUrl, cfg.serviceKey);
    const redirectTo = `${req.nextUrl.origin}/api/auth/callback?codeId=${row.id}&pool=${row.communityPoolId}`;
    const { error } = await supabaseAdmin.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo },
    });
    if (error) {
      secureLog.error('access.verify.magiclink_failed', { requestId, code: normalized, branch, err: error.message });
      return NextResponse.json({ ok: false }, { status: 500 });
    }
    secureLog.info('access.verify.magiclink_sent', { requestId, code: normalized, branch, success: true });
    return NextResponse.json({ ok: true, next: 'check_email' });
  } catch (err: any) {
    secureLog.error('access.verify.error', { requestId, branch, err: err.message });
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

