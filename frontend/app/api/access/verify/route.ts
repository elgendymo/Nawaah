import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { db } from '@/lib/server/database';
import { envConfig } from '@/lib/server/envConfig';
import { secureLog } from '@/lib/server/sanitizeLog';
import { coerceNext } from '@/lib/server/validators';

export async function POST(req: NextRequest) {
  const requestId = randomUUID();
  let branch = 'unknown';
  const cfg = envConfig();

  try {
    const body = await req.json();
    const rawCode = String(body.code || '');
    const normalized = rawCode.trim().toLowerCase();
    const email = typeof body.email === 'string' ? body.email.toLowerCase().trim() : '';

    secureLog.info('access.verify.start', { requestId, code: normalized, hasServiceKey: !!cfg.serviceKey });

    const { data: row, error: codeErr } = await db.getAccessCode(normalized);
    if (codeErr || !row) {
      secureLog.warn('access.verify.invalid', { requestId, code: normalized });
      return NextResponse.json({ code: 'invalid_code', requestId }, { status: 400 });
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

    if (sessionUser) {
      const { error: claimErr } = await db.claimAccessCode(normalized, sessionUser.id);
      if (claimErr) {
        if (claimErr.message === 'invalid_code') {
          secureLog.warn('access.verify.invalid', { requestId, code: normalized });
          return NextResponse.json({ code: 'invalid_code', requestId }, { status: 400 });
        }
        if (claimErr.message === 'code_already_used') {
          secureLog.warn('access.verify.used_other', { requestId, code: normalized });
          return NextResponse.json({ code: 'code_already_used', requestId }, { status: 400 });
        }
        secureLog.error('access.verify.claim_failed', { requestId, err: claimErr.message });
        return NextResponse.json({ code: 'server_error', requestId }, { status: 500 });
      }
      branch = 'resume_with_session';
      await db.upsertUserOnAuth(sessionUser.id, sessionUser.email || '', row.communityPoolId || undefined);
      await db.ensureProfileExists(sessionUser.id);
      secureLog.info('access.verify.success', { requestId, code: normalized, branch, success: true });
      return NextResponse.json({ ok: true, next: coerceNext('dashboard'), userId: sessionUser.id });
    }
    // No session, need email
    if (!email) {
      branch = row.useCount > 0 ? 'resume_email' : 'first_time';
      secureLog.info('access.verify.need_email', { requestId, code: normalized, branch });
      const next = row.useCount > 0 ? 'enter_email' : 'collect_contact';
      return NextResponse.json({ ok: false, next: coerceNext(next) });
    }

    if (!cfg.supabaseUrl || !cfg.serviceKey) {
      secureLog.error('access.verify.config_missing', { requestId, branch });
      return NextResponse.json({ code: 'server_error', requestId }, { status: 500 });
    }
    secureLog.info('access.verify.supabase_admin_init', { requestId, hasServiceKey: !!cfg.serviceKey });
    const supabaseAdmin = createClient(cfg.supabaseUrl, cfg.serviceKey);
    const redirectTo = `${req.nextUrl.origin}/api/auth/callback?code=${normalized}&pool=${row.communityPoolId}`;
    const { error } = await supabaseAdmin.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo },
    });
    if (error) {
      const msg = error.message.toLowerCase();
      secureLog.error('access.verify.magiclink_failed', { requestId, code: normalized, branch, err: error.message });
      if (msg.includes('suspend')) {
        return NextResponse.json({ code: 'account_suspended', requestId }, { status: 400 });
      }
      if (msg.includes('rate limit')) {
        return NextResponse.json({ code: 'rate_limited', requestId }, { status: 429 });
      }
      return NextResponse.json({ code: 'server_error', requestId }, { status: 500 });
    }
    secureLog.info('access.verify.magiclink_sent', { requestId, code: normalized, branch, success: true });
    return NextResponse.json({ ok: true, next: coerceNext('check_email') });
  } catch (err: any) {
    secureLog.error('access.verify.error', { requestId, branch, err: err.message });
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

