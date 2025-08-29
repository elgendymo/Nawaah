import { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';
import { db } from './database';
import { secureLog } from './sanitizeLog';
import { envConfig } from './envConfig';

export interface AuthenticatedRequest extends NextApiRequest {
  userId?: string;
  user?: {
    id: string;
    email: string;
    role?: string;
  };
}

// JWT Authentication middleware for Vercel API routes
export const authMiddleware = async (
  req: AuthenticatedRequest,
  res: NextApiResponse,
  next?: () => void
): Promise<boolean> => {
  try {
    const token = req.cookies.auth_token;

    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return true; // Authentication failed
    }

    const cfg = envConfig();
    // Verify JWT token
    const decoded = jwt.verify(token, cfg.jwtSecret!) as {
      userId: string;
      type: string; 
      iat: number; 
      exp: number 
    };

    if (decoded.type !== 'access') {
      res.status(401).json({ error: 'Invalid token type' });
      return true; // Authentication failed
    }

    // Lookup user via database client (uses service key in prod)
    const { data: user, error } = await db.getUserById(decoded.userId);
    if (error || !user) {
      console.log('🔍 User not found in database, attempting self-heal', {
        userId: decoded.userId,
        error: error?.message
      });

      // Self-heal in Supabase mode: create DB user if missing
      if (cfg.useSupabase && cfg.serviceKey && cfg.supabaseUrl) {
        try {
          const { createClient } = await import('@supabase/supabase-js');
          const supabaseAdmin = createClient(cfg.supabaseUrl, cfg.serviceKey);

          console.log('🔧 Attempting to fetch user from Supabase Auth', { userId: decoded.userId });
          const { data: authUser, error: authErr } = await supabaseAdmin.auth.admin.getUserById(decoded.userId);

          if (!authErr && authUser?.user) {
            const email = authUser.user.email || '';
            const poolId = (authUser.user.user_metadata as any)?.communityPoolId ?? null;

            console.log('✅ Found user in Supabase Auth, creating database record', {
              userId: decoded.userId,
              email: email ? '***' : 'none',
              poolId
            });

            // Create user with explicit ID and proper pool assignment
            const link = await db.createUserWithId(decoded.userId, email, poolId);
            if (!link.error && link.data) {
              console.log('✅ Self-heal successful: created user in database', {
                userId: decoded.userId,
                dbUserId: link.data.id
              });

              req.userId = decoded.userId;
              req.user = { id: String(link.data.id), email: (link.data as any).email };
              if (next) next();
              return false;
            } else {
              console.error('❌ Self-heal failed: could not create user in database', {
                userId: decoded.userId,
                error: link.error?.message
              });
            }
          } else {
            console.error('❌ Self-heal failed: user not found in Supabase Auth', {
              userId: decoded.userId,
              authError: authErr?.message
            });
          }
        } catch (e) {
          console.error('❌ Self-heal exception', {
            userId: decoded.userId,
            error: (e as any)?.message,
            stack: (e as any)?.stack
          });
          secureLog.warn('auth.self_heal_failed', { userId: decoded.userId, err: (e as any)?.message });
        }
      }

      secureLog.warn('auth.user_not_found', { userId: decoded.userId });
      res.status(401).json({
        error: 'User not found',
        message: 'Your account could not be found. Please sign in again.'
      });
      return true; // Authentication failed
    }

    req.userId = decoded.userId;
    req.user = { id: String(user.id), email: (user as any).email, role: (user as any).role };

    if (next) {
      next();
    }
    
    return false; // Authentication successful
  } catch (error) {
    secureLog.error('Authentication error:', error);
    res.status(401).json({ error: 'Invalid or expired token' });
    return true; // Authentication failed
  }
};

// CORS middleware for Vercel
export const corsMiddleware = (req: NextApiRequest, res: NextApiResponse) => {
  const origin = req.headers.origin;
  const allowedOrigins = [
    process.env.NEXT_PUBLIC_FRONTEND_URL,
    'https://nawaah.vercel.app',
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
  ].filter(Boolean);

  // For development, allow localhost origins
  if (process.env.NODE_ENV !== 'production') {
    const port = process.env.PORT || process.env.NEXT_PUBLIC_PORT || '3000';
    allowedOrigins.push(`http://localhost:${port}`, `http://127.0.0.1:${port}`);
  }

  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else if (!origin) {
    // Same-origin requests don't have an origin header
    res.setHeader('Access-Control-Allow-Origin', '*');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-CSRF-Token');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Max-Age', '86400');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return true;
  }
  return false;
};

// Rate limiting for Vercel (simplified)
const requestCounts = new Map<string, { count: number; resetTime: number }>();

export const rateLimitMiddleware = (
    req: NextApiRequest,
    res: NextApiResponse,
    options: { windowMs: number; max: number }
) => {
  const clientId = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
  const key = `${clientId}-${req.url}`;
  const now = Date.now();

  const record = requestCounts.get(key);
  
  if (!record || now > record.resetTime) {
    requestCounts.set(key, { count: 1, resetTime: now + options.windowMs });
    return false;
  }

  if (record.count >= options.max) {
    res.status(429).json({ error: 'Too many requests' });
    return true;
  }

  record.count++;
  return false;
};

// Security headers middleware
export const securityHeadersMiddleware = (req: NextApiRequest, res: NextApiResponse) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', process.env.NODE_ENV === 'production' ? 'DENY' : 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
};