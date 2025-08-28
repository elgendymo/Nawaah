import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { db } from '@/lib/server/database';
import { envConfig } from '@/lib/server/envConfig';
import { secureLog } from '@/lib/server/sanitizeLog';

export async function GET(req: NextRequest) {
  const requestId = randomUUID();
  const cfg = envConfig();

  try {
    const accessToken = req.cookies.get('sb-access-token')?.value;
    if (!accessToken || !cfg.supabaseUrl || !cfg.serviceKey) {
      secureLog.warn('auth.callback.missing_session', { requestId });
      return NextResponse.redirect(new URL('/login', req.nextUrl));
    }

    const supabaseAuth = createClient(cfg.supabaseUrl, cfg.serviceKey, {
      auth: { persistSession: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
    const { data } = await supabaseAuth.auth.getUser();
    const user = data.user;
    if (!user) {
      secureLog.warn('auth.callback.no_user', { requestId });
      return NextResponse.redirect(new URL('/login', req.nextUrl));
    }

    const params = req.nextUrl.searchParams;
    const codeId = params.get('codeId');
    const pool = params.get('pool') || undefined;

    await db.upsertUserOnAuth(user.id, user.email || '', pool || undefined);
    await db.ensureProfileExists(user.id);

    if (codeId) {
      const supabaseAdmin = createClient(cfg.supabaseUrl, cfg.serviceKey, { auth: { persistSession: false } });
      await supabaseAdmin
        .from('access_codes')
        .update({ is_used: true, used_at: new Date().toISOString() })
        .eq('id', codeId);
    }

    secureLog.info('auth.callback.success', { requestId, userId: user.id, codeId, pool });
    return NextResponse.redirect(new URL('/dashboard', req.nextUrl));
  } catch (err: any) {
    secureLog.error('auth.callback.error', { requestId, err: err.message });
    return NextResponse.redirect(new URL('/login', req.nextUrl));
  }
}

