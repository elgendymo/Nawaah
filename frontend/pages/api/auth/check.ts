import { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';
import { corsMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';
import { envConfig } from '@/lib/server/envConfig';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Apply security middleware
  securityHeadersMiddleware(req, res);
  
  if (corsMiddleware(req, res)) return;

  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const token = req.cookies.auth_token;

    if (!token) {
      return res.status(200).json({ authenticated: false });
    }

    // Resolve JWT secret via envConfig (supports SUPABASE_JWT_SECRET and local fallbacks)
    const cfg = envConfig();
    const jwtSecret = cfg.jwtSecret;
    if (!jwtSecret) {
      console.error('JWT secret not configured');
      return res.status(200).json({ authenticated: false });
    }

    // Verify JWT token
    const decoded = jwt.verify(token, jwtSecret) as {
      userId: string;
      type: string; 
      iat: number; 
      exp: number 
    };

    if (decoded.type !== 'access') {
      return res.status(200).json({ authenticated: false });
    }

    return res.status(200).json({ 
      authenticated: true,
      userId: decoded.userId 
    });

  } catch (error) {
    // Log the error for debugging but don't expose it to client
    if (process.env.NODE_ENV === 'development') {
      console.error('Auth check error:', error);
    }
    return res.status(200).json({ authenticated: false });
  }
}