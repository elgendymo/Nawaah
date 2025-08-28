import type { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { randomUUID } from 'crypto';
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

function redactCode(code: string) {
  return code.length <= 2 ? '***' : `${code.substring(0, 2)}***`;
}

function json(res: NextApiResponse, status: number, body: unknown) {
  res.status(status).json(body);
}

// Determine if we're using Supabase or SQLite
function getEnvironmentConfig() {
  const isProduction = process.env.NODE_ENV === 'production';
  const forceSupabase = process.env.FORCE_SUPABASE === 'true';
  const forceSQLite = process.env.FORCE_SQLITE === 'true';

  const useSupabase = (isProduction && !forceSQLite) || forceSupabase;
  const useSQLite = (!isProduction && !forceSupabase) || forceSQLite;

  return {
    useSupabase,
    useSQLite,
    isProduction,
    supabaseUrl: process.env.SUPABASE_URL,
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    jwtSecret: process.env.SUPABASE_JWT_SECRET || process.env.JWT_SECRET,
  };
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
    const accessCode = parsed.data.accessCode.trim().toLowerCase();
    const email = parsed.data.email.toLowerCase();

    // Get environment configuration
    const config = getEnvironmentConfig();

    // Temporary debug log to verify environment and normalization
    // eslint-disable-next-line no-console
    console.log('register.debug', {
      url: config.supabaseUrl || process.env.SUPABASE_URL,
      hasServiceKey: Boolean(config.serviceKey || process.env.SUPABASE_SERVICE_ROLE_KEY),
      normalized: accessCode,
    });

    // Database configuration check
    if (!isDatabaseConfigured()) {
      secureLog.error('register.db_not_configured', { requestId });
      return json(res, 500, { error: 'db_configuration_error' });
    }

    // Environment-specific validation
    if (config.useSupabase) {
      if (!config.supabaseUrl) {
        secureLog.error('register.env_missing', { requestId, var: 'SUPABASE_URL' });
        return json(res, 500, { error: 'server_configuration_error' });
      }
      // Service role key is optional; without it we will fall back to DB-based creation
      if (!config.serviceKey && config.isProduction) {
        secureLog.warn('register.service_key_missing_fallback', { requestId });
      }
    }

    if (!config.jwtSecret) {
      secureLog.error('register.env_missing', {
        requestId,
        var: config.useSupabase ? 'SUPABASE_JWT_SECRET or JWT_SECRET' : 'JWT_SECRET'
      });
      return json(res, 500, { error: 'server_configuration_error' });
    }

    secureLog.info('register.attempt', {
      requestId,
      ip,
      email: redactEmail(email),
      env: process.env.NODE_ENV,
      database: config.useSupabase ? 'supabase' : 'sqlite',
    });

    // --- ATOMICALLY CLAIM ACCESS CODE ---
    let claimedCode: any = null;

    if (typeof (db as any).claimAccessCode === 'function') {
      const { data, error } = await (db as any).claimAccessCode(accessCode);
      if (error || !data) {
        secureLog.warn('register.access_code_invalid_or_used', { requestId });
        return json(res, 400, { error: 'invalid_or_used_access_code' });
      }
      claimedCode = data;
    } else {
      const { data: validCode, error: codeErr } = await db.getAccessCode(accessCode);
      if (codeErr || !validCode) {
        secureLog.warn('register.access_code_invalid_or_used', { requestId });
        return json(res, 400, { error: 'invalid_or_used_access_code' });
      }
      const { error: markErr } = await db.markAccessCodeAsUsed(accessCode);
      if (markErr) {
        secureLog.warn('register.access_code_race', { requestId });
        return json(res, 400, { error: 'invalid_or_used_access_code' });
      }
      claimedCode = validCode;
    }

    // --- USER CREATION: Environment-specific logic ---
    let authUser: { id: string; email: string } | null = null;

    // Normal user creation flow
    if (config.useSupabase && config.serviceKey) {
      // Supabase Auth flow
      const { createClient } = await import('@supabase/supabase-js');
      const supabaseAdmin = createClient(config.supabaseUrl!, config.serviceKey);

      // Check if email already exists
      const { data: usersList, error: listErr } = await supabaseAdmin.auth.admin.listUsers();
      if (listErr) {
        secureLog.error('register.auth_list_failed', { requestId, err: listErr });
        return json(res, 500, { error: 'auth_lookup_failed' });
      }

      const existingUser = usersList?.users?.find(user => user.email === email);
      if (existingUser) {
        secureLog.warn('register.email_exists', { requestId, email: redactEmail(email) });
        return json(res, 400, { error: 'email_already_registered' });
      }

      // Create user in Supabase Auth
      const { data: authData, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: {
          communityPoolId: claimedCode.communityPools.id,
          communityPoolName: claimedCode.communityPools.name,
          inviteCode: accessCode,
        },
      });

      if (createErr || !authData?.user) {
        secureLog.error('register.auth_create_failed', { requestId, err: createErr });
        return json(res, 500, { error: 'auth_create_failed' });
      }

      authUser = { id: authData.user.id, email: authData.user.email ?? email };

      // Ensure a corresponding DB user exists (for API routes that query the users table)
      const { error: linkErr } = await db.createUserWithId(authUser.id, authUser.email, claimedCode.communityPools.id);
      if (linkErr) {
        secureLog.warn('register.link_db_user_failed', { requestId, userId: authUser.id, err: linkErr });
      }

    } else {
      // DB-based flow (works with Supabase anon + RLS or SQLite)
      // Check if user already exists in database
      const { data: existingUser } = await db.getUserByEmail(email);
      if (existingUser) {
        secureLog.warn('register.email_exists', { requestId, email: redactEmail(email) });
        return json(res, 400, { error: 'email_already_registered' });
      }

      // Create user in database
      const { data: newUser, error: createErr } = await db.createUser(email, claimedCode.communityPools.id);

      if (createErr || !newUser) {
        secureLog.error('register.local_user_create_failed', { requestId, err: createErr });
        return json(res, 500, { error: 'user_create_failed' });
      }

      authUser = { id: newUser.id.toString(), email };
      secureLog.info('register.local_user_created', {
        requestId,
        userId: authUser.id,
        database: 'db-client',
      });
    }

    // --- Issue JWTs ---
    const accessToken = jwt.sign(
      { userId: authUser.id, type: 'access' },
      config.jwtSecret!,
      { expiresIn: ACCESS_TOKEN_TTL }
    );
    const refreshToken = jwt.sign(
      { userId: authUser.id, type: 'refresh' },
      config.jwtSecret!,
      { expiresIn: REFRESH_TOKEN_TTL }
    );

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
      communityPool: claimedCode.communityPools.name,
      database: config.useSupabase ? 'supabase' : 'sqlite',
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
    return json(res, 500, { error: 'internal_server_error', requestId });
  }
}