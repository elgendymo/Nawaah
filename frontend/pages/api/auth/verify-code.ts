import { NextApiRequest, NextApiResponse } from 'next';
import { db, isDatabaseConfigured, isSupabaseConfigured } from '@/lib/server/database';

// Simple in-memory rate limiting for production
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

function simpleRateLimit(req: NextApiRequest, res: NextApiResponse): boolean {
  const clientId = (req.headers['x-forwarded-for'] as string) ||
                   (req.headers['x-real-ip'] as string) ||
                   req.socket.remoteAddress ||
                   'unknown';

  const key = `verify-code:${clientId}`;
  const now = Date.now();
  const windowMs = 15 * 60 * 1000; // 15 minutes
  const maxAttempts = 20; // Increased limit to handle testing

  const record = rateLimitStore.get(key);

  // Clean up expired records
  if (!record || now > record.resetTime) {
    rateLimitStore.set(key, { count: 1, resetTime: now + windowMs });
    return false; // Allow request
  }

  if (record.count >= maxAttempts) {
    const remainingTime = Math.ceil((record.resetTime - now) / 60000);
    res.status(429).json({
      error: 'Too many requests',
      retryAfter: remainingTime,
      message: `Rate limit exceeded. Try again in ${remainingTime} minutes.`
    });
    return true; // Block request
  }

  record.count++;
  return false; // Allow request
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    // Basic security headers
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');

    // Handle CORS manually for production reliability
    const origin = req.headers.origin;
    const allowedOrigins = [
      'https://nawaah.vercel.app',
      'http://localhost:3000'
    ];

    if (!origin || allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin || '*');
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }

    if (req.method === 'OPTIONS') {
      return res.status(200).end();
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', ['POST']);
      return res.status(405).json({ error: 'Method not allowed' });
    }

    // Apply rate limiting
    if (simpleRateLimit(req, res)) {
      return; // Request was blocked
    }

    const { accessCode } = req.body;

    if (!accessCode || typeof accessCode !== 'string') {
      return res.status(400).json({
        error: 'Access code is required',
        timestamp: new Date().toISOString()
      });
    }

    // Log attempt with better debugging
    console.log('🔍 Access code verification attempt:', {
      codePrefix: accessCode.substring(0, 3),
      environment: process.env.NODE_ENV,
      timestamp: new Date().toISOString(),
      origin: req.headers.origin,
      userAgent: req.headers['user-agent']?.substring(0, 50)
    });

    // Check database configuration
    if (!isDatabaseConfigured()) {
      console.error('❌ Database is not configured');
      return res.status(500).json({
        error: 'Database configuration error. Please contact support.',
        timestamp: new Date().toISOString()
      });
    }

    // Check if access code exists and is not used
    const { data: validCode, error } = await db.getAccessCode(accessCode);

    if (error) {
      console.error('❌ Database error during access code verification:', {
        error: error.message,
        accessCodePrefix: accessCode.substring(0, 3),
        timestamp: new Date().toISOString(),
        isSupabaseConfigured: isSupabaseConfigured()
      });

      return res.status(500).json({
        error: 'Database connection error. Please try again later.',
        timestamp: new Date().toISOString()
      });
    }

    if (!validCode) {
      console.log('⚠️ Invalid access code attempt:', {
        codePrefix: accessCode.substring(0, 3),
        timestamp: new Date().toISOString()
      });
      return res.status(400).json({
        error: 'Invalid or used access code',
        timestamp: new Date().toISOString()
      });
    }

    console.log('✅ Access code verified successfully:', {
      codePrefix: accessCode.substring(0, 3),
      communityPool: validCode.community_pools?.name,
      timestamp: new Date().toISOString()
    });

    return res.status(200).json({
      valid: true,
      communityPool: validCode.community_pools?.name,
      poolDetails: {
        id: validCode.community_pools?.id,
        name: validCode.community_pools?.name,
        location: validCode.community_pools?.location,
        description: validCode.community_pools?.description
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    console.error('❌ Critical error in verify-code endpoint:', {
      error: errorMessage,
      timestamp: new Date().toISOString(),
      hasSupabaseConfig: isSupabaseConfigured(),
      nodeEnv: process.env.NODE_ENV
    });

    // Handle specific production errors
    if (error instanceof Error && error.message.includes('Production requires Supabase')) {
      return res.status(500).json({
        error: 'Database configuration error. Supabase setup required for production.',
        timestamp: new Date().toISOString()
      });
    }

    return res.status(500).json({
      error: 'Internal server error',
      timestamp: new Date().toISOString()
    });
  }
}