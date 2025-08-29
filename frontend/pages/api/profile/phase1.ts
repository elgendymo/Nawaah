import type { NextApiResponse } from 'next';
import { z } from 'zod';
import { db } from '@/lib/server/database';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware, authMiddleware, AuthenticatedRequest } from '@/lib/server/middleware';
import { secureLog } from '@/lib/server/sanitizeLog';

export const config = {
  runtime: 'nodejs',
  maxDuration: 30,
};

const Phase1Schema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  age: z.union([
    z.number().int().min(18).max(100),
    z.string().transform((val) => {
      const num = parseInt(val, 10);
      if (isNaN(num) || num < 18 || num > 100) {
        throw new Error('Age must be a number between 18 and 100');
      }
      return num;
    })
  ]),
  gender: z.string().trim().min(1, 'Gender is required'),
  city: z.string().trim().min(1, 'City is required'),
  bio: z.string().trim().optional(),
  willingToRelocate: z.string().optional(),
  prayerFrequency: z.string().optional(),
  hijabView: z.string().optional(),
  educationLevel: z.string().optional(),
  smokingView: z.string().optional(),
  hasChildren: z.union([
    z.boolean(),
    z.string().transform((val) => {
      if (val === 'true') return true;
      if (val === 'false') return false;
      throw new Error('hasChildren must be true or false');
    })
  ]).optional(),
  wantsChildren: z.union([
    z.boolean(),
    z.string().transform((val) => {
      if (val === 'true') return true;
      if (val === 'false') return false;
      throw new Error('wantsChildren must be true or false');
    })
  ]).optional(),
});

export default async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  const startTime = Date.now();
  secureLog.info('📝 Phase1 Profile API - Request started', {
    method: req.method,
    timestamp: new Date().toISOString(),
    userAgent: req.headers['user-agent'],
    ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress
  });

  try {
    // Apply security middleware
    securityHeadersMiddleware(req, res);

    if (corsMiddleware(req, res)) {
      secureLog.info('❌ Phase1 Profile API - CORS failed');
      return;
    }

    // Rate limiting
    if (rateLimitMiddleware(req, res, {windowMs: 15 * 60 * 1000, max: 100})) {
      secureLog.info('⚠️ Phase1 Profile API - Rate limit exceeded');
      return;
    }

    // Authenticate user
    const authResult = await authMiddleware(req, res);
    if (authResult) {
      secureLog.info('🔒 Phase1 Profile API - Authentication failed for user:', req.userId || 'unknown');
      return;
    }

    // Now we can safely log the authenticated user ID
    secureLog.info('✅ Phase1 Profile API - User authenticated', {
      userId: req.userId,
      method: req.method
    });

    if (req.method !== 'POST') {
      secureLog.info('❌ Phase1 Profile API - Invalid method:', req.method);
      res.setHeader('Allow', ['POST']);
      return res.status(405).json({ error: 'Method not allowed' });
    }

    secureLog.info('🔍 Phase1 Profile API - Validating payload', {
      userId: req.userId,
      payloadKeys: Object.keys(req.body || {}),
      payloadSample: {
        firstName: req.body?.firstName ? '***' : undefined,
        lastName: req.body?.lastName ? '***' : undefined,
        age: req.body?.age,
        gender: req.body?.gender,
        city: req.body?.city,
        hasChildren: req.body?.hasChildren,
        wantsChildren: req.body?.wantsChildren
      }
    });

    const parsed = Phase1Schema.safeParse(req.body);
    if (!parsed.success) {
      secureLog.error('❌ Phase1 Profile API - Validation failed', {
        userId: req.userId,
        errors: parsed.error.flatten(),
        receivedData: req.body
      });
      return res.status(400).json({ 
        error: 'validation_error', 
        details: parsed.error.flatten(),
        message: 'Please check your input data and try again'
      });
    }

    secureLog.info('✅ Phase1 Profile API - Validation passed, saving to database', {
      userId: req.userId
    });

    const { data: profile, error } = await db.upsertProfilePhase1(req.userId!, parsed.data);
    
    if (error) {
      secureLog.error('❌ Phase1 Profile API - Database error', {
        userId: req.userId,
        error: error.message || error,
        duration: Date.now() - startTime
      });
      return res.status(500).json({ 
        error: 'Failed to save profile',
        message: 'Database error occurred while saving your profile'
      });
    }

    secureLog.info('✅ Phase1 Profile API - Success', {
      userId: req.userId,
      profileId: profile?.id,
      duration: Date.now() - startTime
    });

    return res.status(200).json({ success: true, profile });
  } catch (error) {
    secureLog.error('💥 Phase1 Profile API - Unexpected error', {
      userId: req.userId,
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      duration: Date.now() - startTime
    });
    
    return res.status(500).json({ 
      error: 'Internal server error',
      message: 'An unexpected error occurred while processing your request'
    });
  }
}
