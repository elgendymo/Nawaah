import { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';
import { db, isDatabaseConfigured } from '@/lib/server/database';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';
import { secureLog } from '@/lib/server/sanitizeLog';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Apply security middleware
  securityHeadersMiddleware(req, res);
  
  if (corsMiddleware(req, res)) return;
  
  // Rate limiting: 20 requests per 15 minutes for token refresh
  if (rateLimitMiddleware(req, res, { windowMs: 15 * 60 * 1000, max: 20 })) {
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const refreshToken = req.cookies.refresh_token;

    if (!refreshToken) {
      return res.status(401).json({ error: 'Refresh token required' });
    }

    // Check if JWT_SECRET is available
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      console.error('JWT_SECRET environment variable is not set');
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
      return res.status(401).json({ error: 'Invalid token type' });
    }

    // Check if database is properly configured
    if (!isDatabaseConfigured()) {
      console.error('Database is not configured - cannot verify user for token refresh');
      return res.status(500).json({
        error: 'Database configuration error. Please contact support.'
      });
    }

    // Verify user still exists
    const { data: user, error } = await db.getUserById(decoded.userId);

    if (error || !user) {
      secureLog.warn('Token refresh failed - user not found');
      return res.status(401).json({ error: 'User not found' });
    }

    // Generate new access token
    const newAccessToken = jwt.sign(
      { userId: user.id, type: 'access' },
      jwtSecret,
      { expiresIn: '1h' }
    );

    // Set new access token cookie
    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict' as const,
      path: '/',
      maxAge: 3600 // 1 hour
    };

    res.setHeader('Set-Cookie', 
      `auth_token=${newAccessToken}; ${Object.entries(cookieOptions)
        .map(([k, v]) => k === 'maxAge' ? `Max-Age=${v}` : `${k}=${v}`)
        .join('; ')}`
    );

    secureLog.info('Token refreshed successfully');

    return res.status(200).json({
      success: true,
      message: 'Token refreshed successfully'
    });

  } catch (error) {
    secureLog.error('Error in token refresh:', error);
    return res.status(401).json({ error: 'Invalid or expired refresh token' });
  }
}