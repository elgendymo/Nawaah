import type { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { createHash, randomUUID } from 'crypto';
import { serialize as serializeCookie } from 'cookie';
import { db, isDatabaseConfigured } from '@/lib/server/database';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';
import { secureLog } from '@/lib/server/sanitizeLog';

// --- Config knobs (tune as needed) ---
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX = 5; // per window
const ACCESS_TOKEN_TTL = '1h';
const REFRESH_TOKEN_TTL = '7d';

// Use SameSite=None in prod to allow cross-origin cookies (common with Vercel frontends)
const sameSiteProd: 'none' | 'lax' | 'strict' = 'none';

// Zod schema for strong validation & clean errors
const RegisterSchema = z.object({
  accessCode: z.string().trim().min(1, 'Access code is required').max(128),
  email: z.string().trim().email('Valid email is required').max(320),
});

function nowMs() {
  return Number(process.hrtime.bigint() / BigInt(1e6)); // ms
}

function redactEmail(email: string) {
  // basic redaction for logs: j***@d***.com
  const [u, d] = email.split('@');
  if (!u || !d) return '[redacted]';
  const uR = u.length <= 1 ? '*' : `${u[0]}***`;
  const dParts = d.split('.');
  const domain = dParts[0] ?? '';
  const tld = dParts.slice(1).join('.') || '';
  const dR = domain.length <= 1 ? '*' : `${domain[0]}***`;
  return `${uR}@${dR}${tld ? '.' + tld : ''}`;
}

function json(res: NextApiResponse, status: number, body: unknown) {
  res.status(status).json(body);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Security headers first
  securityHeadersMiddleware(req, res);
  if (corsMiddleware(req, res)) return;

  // Only POST
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return json(res, 405, { error: 'method_not_allowed' });
  }

  // Rate limit (keyed by IP + stable hash of email if present)
  const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
  const emailForKey = typeof req.body?.email === 'string' ? req.body.email : '';
  const emailHash = createHash('sha256').update(emailForKey.toLowerCase()).digest('hex').slice(0, 16);
  if (rateLimitMiddleware(req, res, {windowMs: RATE_WINDOW_MS, max: RATE_MAX})) {
    return;
  }

  const started = nowMs();
  const requestId = randomUUID();

  try {
    // Validate input
    const parsed = RegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      secureLog.warn('register.validation_failed', { requestId, issues: parsed.error.issues });
      return json(res, 400, { error: 'validation_error', details: parsed.error.flatten() });
    }

    // Normalize
    const accessCode = parsed.data.accessCode.toUpperCase();
    const email = parsed.data.email.toLowerCase();

    // Env/config guards
    if (!isDatabaseConfigured()) {
      secureLog.error('register.db_not_configured', { requestId });
      return json(res, 500, { error: 'db_configuration_error' });
    }
    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const jwtSecret = process.env.SUPABASE_JWT_SECRET || process.env.JWT_SECRET;

    if (!supabaseUrl) {
      secureLog.error('register.env_missing', { requestId, var: 'SUPABASE_URL' });
      return json(res, 500, { error: 'server_configuration_error' });
    }
    if (!serviceKey && process.env.NODE_ENV === 'production') {
      secureLog.error('register.env_missing', { requestId, var: 'SUPABASE_SERVICE_ROLE_KEY' });
      return json(res, 500, { error: 'server_configuration_error' });
    }
    if (!jwtSecret) {
      secureLog.error('register.env_missing', { requestId, var: 'SUPABASE_JWT_SECRET or JWT_SECRET' });
      return json(res, 500, { error: 'server_configuration_error' });
    }

    secureLog.info('register.attempt', {
      requestId,
      ip,
      email: redactEmail(email),
      env: process.env.NODE_ENV,
    });

    // --- ATOMICALLY CLAIM ACCESS CODE ---
    // Recommended: implement db.claimAccessCode(code) to "update where is_used=false returning *"
    // and get the code + related community in one round-trip safely.
    let claimedCode:
        | { id: string; code: string; community_pools: { id: string; name: string } }
        | null = null;

    if (typeof (db as any).claimAccessCode === 'function') {
      const { data, error } = await (db as any).claimAccessCode(accessCode);
      if (error || !data) {
        secureLog.warn('register.access_code_invalid_or_used', { requestId });
        return json(res, 400, { error: 'invalid_or_used_access_code' });
      }
      claimedCode = data;
    } else {
      // Fallback (less ideal, two-step): get + mark used; still try to be safe server-side
      const { data: validCode, error: codeErr } = await db.getAccessCode(accessCode);
      if (codeErr || !validCode) {
        secureLog.warn('register.access_code_invalid', { requestId });
        return json(res, 400, { error: 'invalid_or_used_access_code' });
      }
      // Try to mark as used; if another request won the race, this should fail in your db layer
      const { error: markErr, data: markOk } = await db.markAccessCodeAsUsed(validCode.id);
      if (markErr || markOk === false) {
        secureLog.warn('register.access_code_race', { requestId });
        return json(res, 400, { error: 'invalid_or_used_access_code' });
      }
      claimedCode = {
        id: validCode.id,
        code: validCode.code,
        community_pools: {
          id: validCode.community_pools.id,
          name: validCode.community_pools.name,
        },
      };
    }

    // --- SUPABASE AUTH: ensure email not already registered ---
    let authUser:
        | { id: string; email: string | undefined }
        | null = null;

    if (serviceKey) {
      const { createClient } = await import('@supabase/supabase-js');
      const supabaseAdmin = createClient(supabaseUrl, serviceKey);

      // Get all users and manually filter by email (no server-side filter available)
      const { data: usersList, error: listErr } = await supabaseAdmin.auth.admin.listUsers();

      if (listErr) {
        secureLog.error('register.auth_list_failed', { requestId, err: listErr });
        return json(res, 500, { error: 'auth_lookup_failed' });
      }

      // Check if email already exists by filtering the user list
      const existingUser = usersList?.users?.find(user => user.email === email);

      if (existingUser) {
        secureLog.warn('register.email_exists', { requestId, email: redactEmail(email) });
        return json(res, 400, { error: 'email_already_registered' });
      }

      // Create user (auto-confirm)
      const { data: authData, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: {
          communityPoolId: claimedCode!.community_pools.id,
          communityPoolName: claimedCode!.community_pools.name,
          inviteCode: accessCode,
        },
      });

      if (createErr || !authData?.user) {
        secureLog.error('register.auth_create_failed', { requestId, err: createErr });
        return json(res, 500, { error: 'auth_create_failed' });
      }

      authUser = { id: authData.user.id, email: authData.user.email ?? email };
    } else {
      // Dev fallback only (no service key)
      authUser = { id: `dev_${randomUUID()}`, email };
      secureLog.warn('register.dev_fallback_user', { requestId });
    }

    // --- Issue JWTs ---
    const accessToken = jwt.sign({ userId: authUser.id, type: 'access' }, jwtSecret, { expiresIn: ACCESS_TOKEN_TTL });
    const refreshToken = jwt.sign({ userId: authUser.id, type: 'refresh' }, jwtSecret, { expiresIn: REFRESH_TOKEN_TTL });

    // --- Cookies (httpOnly, secure, cross-site friendly in prod) ---
    const isProd = process.env.NODE_ENV === 'production';
    const cookieCommon = {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? sameSiteProd : ('lax' as const),
      path: '/',
    };

    const cookies: string[] = [
      serializeCookie('auth_token', accessToken, { ...cookieCommon, maxAge: 60 * 60 /* 1h */ }),
      serializeCookie('refresh_token', refreshToken, { ...cookieCommon, maxAge: 7 * 24 * 60 * 60 /* 7d */ }),
    ];

    res.setHeader('Set-Cookie', cookies);

    secureLog.info('register.success', {
      requestId,
      userId: authUser.id,
      email: redactEmail(email),
      communityPool: claimedCode!.community_pools.name,
      durationMs: nowMs() - started,
    });

    return json(res, 201, {
      success: true,
      message: 'Registration successful',
      user: { id: authUser.id, email: authUser.email },
      requestId,
    });
  } catch (err: any) {
    secureLog.error('register.unexpected', {
      requestId,
      err: { message: err?.message, code: err?.code, stack: err?.stack },
      durationMs: nowMs() - started,
    });
    // Don’t leak internal errors to the client
    return json(res, 500, { error: 'internal_server_error', requestId });
  }
}