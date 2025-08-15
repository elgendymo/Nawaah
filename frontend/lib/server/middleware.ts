import { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';
import { supabase } from './supabase';
import { secureLog } from './sanitizeLog';

export interface AuthenticatedRequest extends NextApiRequest {
  userId?: string;
  user?: {
    id: string;
    email: string;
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

    // Verify JWT token
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { 
      userId: string; 
      type: string; 
      iat: number; 
      exp: number 
    };

    if (decoded.type !== 'access') {
      res.status(401).json({ error: 'Invalid token type' });
      return true; // Authentication failed
    }

    // Check if Supabase is configured before using it
    if (!supabase) {
      console.error('Supabase not configured - cannot authenticate user');
      res.status(500).json({ error: 'Database configuration error' });
      return true; // Authentication failed
    }

    // Get user from Supabase
    const { data: user, error } = await supabase
      .from('users')
      .select('id, email')
      .eq('id', decoded.userId)
      .single();

    if (error || !user) {
      secureLog.warn('User not found during authentication', { userId: decoded.userId });
      res.status(401).json({ error: 'User not found' });
      return true; // Authentication failed
    }

    req.userId = decoded.userId;
    req.user = user;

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
    'http://localhost:3000',
    'https://nawaah.vercel.app',
    process.env.NEXT_PUBLIC_FRONTEND_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : ''
  ].filter(Boolean);

  // For development, allow localhost origins
  if (process.env.NODE_ENV !== 'production') {
    allowedOrigins.push('http://localhost:3000', 'http://127.0.0.1:3000');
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
    options: { windowMs: number; max: number; key: string }
) => {
  const clientId = req.headers['x-forwarded-for'] || req.connection.remoteAddress || 'unknown';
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
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
};