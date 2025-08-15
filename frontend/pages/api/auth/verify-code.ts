import { NextApiRequest, NextApiResponse } from 'next';
import { db, isDatabaseConfigured, isSupabaseConfigured } from '@/lib/server/database';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';
import { secureLog } from '@/lib/server/sanitizeLog';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Apply security middleware
  securityHeadersMiddleware(req, res);
  
  if (corsMiddleware(req, res)) return;
  
  // Rate limiting: 10 requests per 15 minutes
  if (rateLimitMiddleware(req, res, { windowMs: 15 * 60 * 1000, max: 10 })) {
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { accessCode } = req.body;

    if (!accessCode) {
      return res.status(400).json({ error: 'Access code is required' });
    }

    // Enhanced database configuration check with detailed logging
    if (!isDatabaseConfigured()) {
      console.error('❌ Database is not configured - cannot verify access code');
      return res.status(500).json({
        error: 'Database configuration error. Please contact support.',
        ...(process.env.NODE_ENV === 'development' && {
          debug: {
            isDatabaseConfigured: isDatabaseConfigured(),
            isSupabaseConfigured: isSupabaseConfigured(),
            nodeEnv: process.env.NODE_ENV
          }
        })
      });
    }

    // Production debugging - log configuration status
    if (process.env.NODE_ENV === 'production') {
      console.log('🔍 Database configuration check:', {
        isDatabaseConfigured: isDatabaseConfigured(),
        isSupabaseConfigured: isSupabaseConfigured(),
        nodeEnv: process.env.NODE_ENV,
        timestamp: new Date().toISOString()
      });
    }

    secureLog.info('Access code verification attempt', {
      codePrefix: accessCode.substring(0, 3),
      environment: process.env.NODE_ENV
    });

    // Check if access code exists and is not used
    const { data: validCode, error } = await db.getAccessCode(accessCode);

    if (error) {
      secureLog.error('Database error during access code verification:', error);

      // Enhanced error handling for production
      if (process.env.NODE_ENV === 'production') {
        console.error('❌ Database error in production:', {
          error: error.message,
          accessCodePrefix: accessCode.substring(0, 3),
          timestamp: new Date().toISOString()
        });
      }

      // Check if it's a connection error vs other types of errors
      if (error.message.includes('database') || error.message.includes('SQLITE') || error.message.includes('connection')) {
        return res.status(500).json({
          error: 'Database connection error. Please try again later.',
          ...(process.env.NODE_ENV === 'development' && {
            debug: { originalError: error.message }
          })
        });
      }

      return res.status(500).json({
        error: 'Internal server error',
        ...(process.env.NODE_ENV === 'development' && {
          debug: { originalError: error.message }
        })
      });
    }

    if (!validCode) {
      secureLog.warn('Invalid access code verification attempt', {
        codePrefix: accessCode.substring(0, 3)
      });
      return res.status(400).json({ error: 'Invalid or used access code' });
    }

    secureLog.info('Access code verified successfully', {
      codePrefix: accessCode.substring(0, 3),
      communityPool: validCode.community_pools?.name
    });

    // Production success logging
    if (process.env.NODE_ENV === 'production') {
      console.log('✅ Access code verified successfully in production:', {
        codePrefix: accessCode.substring(0, 3),
        communityPool: validCode.community_pools?.name,
        timestamp: new Date().toISOString()
      });
    }

    return res.status(200).json({
      valid: true,
      communityPool: validCode.community_pools?.name,
      poolDetails: {
        id: validCode.community_pools?.id,
        name: validCode.community_pools?.name,
        location: validCode.community_pools?.location,
        description: validCode.community_pools?.description
      }
    });

  } catch (error) {
    secureLog.error('Error in access code verification:', error);

    // Enhanced error logging for production debugging
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : undefined;

    if (process.env.NODE_ENV === 'production') {
      console.error('❌ Critical error in verify-code endpoint:', {
        error: errorMessage,
        userAgent: req.headers['user-agent'],
        origin: req.headers.origin,
        timestamp: new Date().toISOString(),
        hasSupabaseConfig: isSupabaseConfigured()
      });
    }

    // Provide different error messages based on the error type
    if (error instanceof Error) {
      if (error.message.includes('Production requires Supabase')) {
        return res.status(500).json({
          error: 'Database configuration error. Please contact support.',
          ...(process.env.NODE_ENV === 'development' && {
            debug: {
              message: 'Supabase configuration required in production',
              originalError: error.message
            }
          })
        });
      }

      if (error.message.includes('database') || error.message.includes('SQLITE') || error.message.includes('connection')) {
        return res.status(500).json({
          error: 'Database connection error. Please try again later.',
          ...(process.env.NODE_ENV === 'development' && {
            debug: { originalError: error.message, stack: errorStack }
          })
        });
      }
    }

    return res.status(500).json({
      error: 'Internal server error',
      ...(process.env.NODE_ENV === 'development' && {
        debug: {
          message: errorMessage,
          stack: errorStack,
          isDatabaseConfigured: isDatabaseConfigured(),
          isSupabaseConfigured: isSupabaseConfigured()
        }
      })
    });
  }
}