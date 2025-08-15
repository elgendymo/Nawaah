import { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';
import { db, isDatabaseConfigured } from '@/lib/server/database';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';
import { secureLog } from '@/lib/server/sanitizeLog';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Apply security middleware
  securityHeadersMiddleware(req, res);
  
  if (corsMiddleware(req, res)) return;
  
  // Rate limiting: 10 requests per 15 minutes for login
  if (rateLimitMiddleware(req, res, { windowMs: 15 * 60 * 1000, max: 10 })) {
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Valid email is required' });
    }

    // Check if database is properly configured
    if (!isDatabaseConfigured()) {
      console.error('Database is not configured - cannot process login');
      return res.status(500).json({
        error: 'Database configuration error. Please contact support.'
      });
    }

    secureLog.info('Login attempt initiated');

    // Find user by email
    const { data: user, error } = await db.getUserByEmail(email);

    if (error || !user) {
      secureLog.warn('Login attempt with non-existent email');
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check if JWT_SECRET is available
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      console.error('JWT_SECRET environment variable is not set');
      return res.status(500).json({ error: 'Server configuration error' });
    }

    // Generate JWT tokens
    const accessToken = jwt.sign(
      { userId: user.id, type: 'access' },
      jwtSecret,
      { expiresIn: '1h' }
    );

    const refreshToken = jwt.sign(
      { userId: user.id, type: 'refresh' },
      jwtSecret,
      { expiresIn: '7d' }
    );

    // Set httpOnly cookies
    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict' as const,
      path: '/'
    };

    res.setHeader('Set-Cookie', [
      `auth_token=${accessToken}; ${Object.entries({
        ...cookieOptions,
        maxAge: 3600 // 1 hour
      }).map(([k, v]) => k === 'maxAge' ? `Max-Age=${v}` : `${k}=${v}`).join('; ')}`,
      `refresh_token=${refreshToken}; ${Object.entries({
        ...cookieOptions,
        maxAge: 604800 // 7 days
      }).map(([k, v]) => k === 'maxAge' ? `Max-Age=${v}` : `${k}=${v}`).join('; ')}`
    ]);

    secureLog.info('User logged in successfully');

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      user: {
        id: user.id,
        email: user.email
      }
    });

  } catch (error) {
    secureLog.error('Error in login:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}