import type { NextApiResponse } from 'next';
import { z } from 'zod';
import { db } from '@/lib/server/database';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware, authMiddleware, AuthenticatedRequest } from '@/lib/server/middleware';
import { secureLog } from '@/lib/server/sanitizeLog';

const PreferencesSchema = z.object({
  acceptCities: z.array(z.string()).optional(),
  acceptRelocate: z.array(z.string()).optional(),
  acceptPrayer: z.array(z.string()).optional(),
  acceptEducation: z.array(z.string()).optional(),
  acceptSmoking: z.array(z.string()).optional(),
  acceptHasChildren: z.array(z.boolean()).optional(),
  acceptWantsChildren: z.array(z.boolean()).optional(),
  ageMin: z.number().int().min(18).max(100).optional(),
  ageMax: z.number().int().min(18).max(100).optional(),
  importanceOverrides: z.record(z.string()).optional(),
  dealBreakers: z.array(z.string()).optional(),
});

export default async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  const startTime = Date.now();
  secureLog.info('📝 Preferences API - Request started', {
    method: req.method,
    userId: req.userId || 'undefined',
    timestamp: new Date().toISOString(),
    userAgent: req.headers['user-agent'],
    ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress
  });

  try {
    // Apply security middleware
    securityHeadersMiddleware(req, res);

    if (corsMiddleware(req, res)) {
      secureLog.info('❌ Preferences API - CORS failed');
      return;
    }

    // Rate limiting
    if (rateLimitMiddleware(req, res, {windowMs: 15 * 60 * 1000, max: 100})) {
      secureLog.info('⚠️ Preferences API - Rate limit exceeded for user:', req.userId);
      return;
    }

    // Authenticate user
    const authResult = await authMiddleware(req, res);
    if (authResult) {
      secureLog.info('🔒 Preferences API - Authentication failed');
      return;
    }

    if (req.method === 'GET') {
      secureLog.info('🔍 Preferences API GET - Fetching preferences for user:', req.userId);

      const { data: preferences, error } = await db.getPartnerPreferences(req.userId!);
      
      if (error) {
        secureLog.error('❌ Preferences API GET - Database error', {
          userId: req.userId,
          error: error.message,
          duration: Date.now() - startTime
        });
        return res.status(500).json({ 
          error: 'Failed to fetch preferences',
          message: 'Unable to retrieve your partner preferences at this time'
        });
      }

      secureLog.info('✅ Preferences API GET - Success', {
        userId: req.userId,
        hasPreferences: !!preferences,
        duration: Date.now() - startTime
      });

      return res.status(200).json({ success: true, data: preferences });
    }

    if (req.method === 'POST') {
      secureLog.info('🔍 Preferences API POST - Validating payload', {
        userId: req.userId,
        payloadKeys: Object.keys(req.body || {}),
        hasAgeRange: !!(req.body?.ageMin || req.body?.ageMax),
        hasPreferences: !!(req.body?.acceptCities || req.body?.acceptRelocate || req.body?.acceptPrayer)
      });

      // Validate age range
      if (req.body?.ageMin && req.body?.ageMax && req.body.ageMin > req.body.ageMax) {
        secureLog.error('❌ Preferences API POST - Invalid age range', {
          userId: req.userId,
          ageMin: req.body.ageMin,
          ageMax: req.body.ageMax
        });
        return res.status(400).json({ 
          error: 'Minimum age cannot be greater than maximum age',
          message: 'Please check your age range preferences'
        });
      }

      // Validate age values
      const { ageMin, ageMax } = req.body || {};
      if ((ageMin && (ageMin < 18 || ageMin > 100)) || (ageMax && (ageMax < 18 || ageMax > 100))) {
        secureLog.error('❌ Preferences API POST - Age out of valid range', {
          userId: req.userId,
          ageMin,
          ageMax
        });
        return res.status(400).json({ 
          error: 'Age values must be between 18 and 100',
          message: 'Please enter valid age preferences'
        });
      }

      const parsed = PreferencesSchema.safeParse(req.body);
      if (!parsed.success) {
        secureLog.error('❌ Preferences API POST - Validation failed', {
          userId: req.userId,
          errors: parsed.error.flatten(),
          receivedData: req.body
        });
        return res.status(400).json({ 
          error: 'validation_error', 
          details: parsed.error.flatten(),
          message: 'Please check your preferences data and try again'
        });
      }

      secureLog.info('✅ Preferences API POST - Validation passed, saving to database', {
        userId: req.userId
      });

      const { data: savedPreferences, error } = await db.upsertPartnerPreferences(req.userId!, parsed.data);
      
      if (error) {
        secureLog.error('❌ Preferences API POST - Database error', {
          userId: req.userId,
          error: error.message,
          duration: Date.now() - startTime
        });
        return res.status(500).json({ 
          error: 'Failed to save preferences',
          message: 'Unable to save your partner preferences at this time'
        });
      }

      secureLog.info('✅ Preferences API POST - Success', {
        userId: req.userId,
        preferencesId: savedPreferences?.id,
        duration: Date.now() - startTime
      });

      return res.status(200).json({ 
        success: true, 
        message: 'Preferences saved successfully',
        data: savedPreferences
      });
    }

    // Method not allowed
    secureLog.info('❌ Preferences API - Invalid method:', req.method);
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });

  } catch (error) {
    secureLog.error('💥 Preferences API - Unexpected error', {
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