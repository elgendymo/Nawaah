import { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';
import { serialize as serializeCookie } from 'cookie';
import { db, isDatabaseConfigured } from '@/lib/server/database';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';
import { secureLog } from '@/lib/server/sanitizeLog';
import { envConfig } from '@/lib/server/envConfig';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Apply security middleware
  securityHeadersMiddleware(req, res);
  
  if (corsMiddleware(req, res)) return;
  
  // Rate limiting: 20 requests per 15 minutes for token refresh
  if (rateLimitMiddleware(req, res, {windowMs: 15 * 60 * 1000, max: 20})) {
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Helper to clear auth cookies (match prod cookie attributes)
  const clearAuthCookies = () => {
    const isProd = process.env.NODE_ENV === 'production';
    const common = {
      httpOnly: true,
      secure: isProd,
      sameSite: (isProd ? 'none' : 'lax') as 'lax' | 'strict' | 'none',
      path: '/',
      maxAge: 0,
    };
    res.setHeader('Set-Cookie', [
      serializeCookie('auth_token', '', common),
      serializeCookie('refresh_token', '', common),
    ]);
  };

  try {
    const refreshToken = req.cookies.refresh_token;

    if (!refreshToken) {
      // No refresh token -> clear any stale cookies and return 401
      clearAuthCookies();
      return res.status(401).json({ error: 'Refresh token required' });
    }

    // Resolve JWT secret
    const cfg = envConfig();
    const jwtSecret = cfg.jwtSecret;
    if (!jwtSecret) {
      console.error('JWT secret not configured');
      return res.status(500).json({ error: 'Server configuration error' });
    }

    // Verify refresh token
    const decoded = jwt.verify(refreshToken, jwtSecret) as {
      userId: string;
      type: string; 
      iat: number; 
      exp: number 
    };

    if (decoded.type !== 'refresh') {
      clearAuthCookies();
      return res.status(401).json({ error: 'Invalid token type' });
    }

    // Check if database is properly configured
    if (!isDatabaseConfigured()) {
      console.error('Database is not configured - cannot verify user for token refresh');
      return res.status(500).json({
        error: 'Database configuration error. Please contact support.'
      });
    }

    // Verify user still exists in DB, or fall back to Supabase Auth in Supabase mode
    let userIdForToken = decoded.userId;
    let emailForToken: string | undefined;

    const { data: user, error } = await db.getUserById(decoded.userId);

    if (error || !user) {
      if (cfg.useSupabase && cfg.serviceKey && cfg.supabaseUrl) {
        try {
          const { createClient } = await import('@supabase/supabase-js');
          const supabaseAdmin = createClient(cfg.supabaseUrl, cfg.serviceKey);
          const { data: authUser, error: authErr } = await supabaseAdmin.auth.admin.getUserById(decoded.userId);
          if (authErr || !authUser?.user) {
            secureLog.warn('Token refresh failed - user not found', { userId: decoded.userId });
            clearAuthCookies();
            return res.status(401).json({ error: 'User not found' });
          }
          emailForToken = authUser.user.email || undefined;
          // Best effort: create/link DB user, but do not fail if it errors (table may not exist)
          const poolId = (authUser.user.user_metadata as any)?.communityPoolId ?? 1;
          const link = await db.createUserWithId(decoded.userId, authUser.user.email || '', poolId);
          if (link.error) {
            secureLog.warn('refresh.link_db_user_failed', { userId: decoded.userId, err: link.error });
          }
        } catch (e) {
          secureLog.warn('refresh.supabase_lookup_failed', { userId: decoded.userId, err: (e as any)?.message });
          // On lookup failure, fail closed and clear cookies to avoid loops
          clearAuthCookies();
          return res.status(401).json({ error: 'User not found' });
        }
      } else {
        secureLog.warn('Token refresh failed - user not found', { userId: decoded.userId });
        clearAuthCookies();
        return res.status(401).json({ error: 'User not found' });
      }
    } else {
      emailForToken = (user as any).email;
    }

    // Generate new access token
    const newAccessToken = jwt.sign(
      { userId: userIdForToken, type: 'access' },
      jwtSecret,
      { expiresIn: '1h' }
    );

    // Set new access token cookie using cookie serializer
    const isProd = process.env.NODE_ENV === 'production';
    const cookieOptions = {
      httpOnly: true,
      secure: isProd,
      sameSite: (isProd ? 'none' : 'lax') as 'lax' | 'strict' | 'none',
      path: '/',
      maxAge: 60 * 60 // 1 hour
    };

    res.setHeader('Set-Cookie', 
      serializeCookie('auth_token', newAccessToken, cookieOptions)
    );

    secureLog.info('Token refreshed successfully');

    return res.status(200).json({
      success: true,
      message: 'Token refreshed successfully'
    });

  } catch (error) {
    secureLog.error('Error in token refresh:', error);
    // On any verification error, clear cookies to prevent refresh loops
    try { clearAuthCookies(); } catch {}
    return res.status(401).json({ error: 'Invalid or expired refresh token' });
  }
}