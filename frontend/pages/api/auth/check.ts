import { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';
import { corsMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';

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

    // Check if JWT_SECRET is available
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      console.error('JWT_SECRET environment variable is not set');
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