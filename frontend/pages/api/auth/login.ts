import type { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { serialize as serializeCookie } from 'cookie';
import { db, isDatabaseConfigured } from '@/lib/server/database';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';
import { secureLog } from '@/lib/server/sanitizeLog';
import { envConfig } from '@/lib/server/envConfig';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Apply security middleware
  securityHeadersMiddleware(req, res);
  
  if (corsMiddleware(req, res)) return;
  
  // Rate limiting: 10 requests per 15 minutes for login
  if (rateLimitMiddleware(req, res, {windowMs: 15 * 60 * 1000, max: 10})) {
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

    // Resolve JWT secret
    const cfg = envConfig();
    const jwtSecret = cfg.jwtSecret;
    if (!jwtSecret) {
      console.error('JWT secret not configured');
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

    // Set httpOnly cookies using cookie serializer (SameSite=None in prod)
    const isProd = process.env.NODE_ENV === 'production';
    const cookieCommon = {
      httpOnly: true,
      secure: isProd,
      sameSite: (isProd ? 'none' : 'lax') as 'lax' | 'strict' | 'none',
      path: '/',
    };

    res.setHeader('Set-Cookie', [
      serializeCookie('auth_token', accessToken, { ...cookieCommon, maxAge: 60 * 60 }),
      serializeCookie('refresh_token', refreshToken, { ...cookieCommon, maxAge: 7 * 24 * 60 * 60 }),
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