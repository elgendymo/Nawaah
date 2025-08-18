import type { NextApiResponse } from 'next';
import { z } from 'zod';
import { db } from '@/lib/server/database';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware, authMiddleware, AuthenticatedRequest } from '@/lib/server/middleware';
import { matchingTriggers } from '@/lib/matching/triggers';

const Phase2Schema = z.object({
  deenRank: z.number().int().min(1).max(5),
  familyRank: z.number().int().min(1).max(5),
  careerRank: z.number().int().min(1).max(5),
  financialStabilityRank: z.number().int().min(1).max(5),
  lifestyleRank: z.number().int().min(1).max(5),
});

export default async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  const startTime = Date.now();
  console.log('📝 Phase2 Profile API - Request started', {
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
      console.log('❌ Phase2 Profile API - CORS failed');
      return;
    }

    // Rate limiting
    if (rateLimitMiddleware(req, res, {windowMs: 15 * 60 * 1000, max: 100})) {
      console.log('⚠️ Phase2 Profile API - Rate limit exceeded for user:', req.userId);
      return;
    }

    // Authenticate user
    const authResult = await authMiddleware(req, res);
    if (authResult) {
      console.log('🔒 Phase2 Profile API - Authentication failed');
      return;
    }

    if (req.method !== 'POST') {
      console.log('❌ Phase2 Profile API - Invalid method:', req.method);
      res.setHeader('Allow', ['POST']);
      return res.status(405).json({ error: 'Method not allowed' });
    }

    console.log('🔍 Phase2 Profile API - Validating payload', {
      userId: req.userId,
      payloadKeys: Object.keys(req.body || {}),
      payload: req.body
    });

    // Validate that all ranks are unique
    const ranks = [req.body?.deenRank, req.body?.familyRank, req.body?.careerRank, req.body?.financialStabilityRank, req.body?.lifestyleRank];
    const uniqueRanks = new Set(ranks.filter(r => r !== undefined));
    
    if (ranks.length === 5 && uniqueRanks.size !== 5) {
      console.error('❌ Phase2 Profile API - Duplicate ranks detected', {
        userId: req.userId,
        ranks,
        uniqueCount: uniqueRanks.size
      });
      return res.status(400).json({ 
        error: 'validation_error', 
        message: 'All ranks must be unique. Please assign each value (1-5) to exactly one category.',
        details: { ranks }
      });
    }

    const parsed = Phase2Schema.safeParse(req.body);
    if (!parsed.success) {
      console.error('❌ Phase2 Profile API - Validation failed', {
        userId: req.userId,
        errors: parsed.error.flatten(),
        receivedData: req.body
      });
      return res.status(400).json({ 
        error: 'validation_error', 
        details: parsed.error.flatten(),
        message: 'Please check your ranking values and try again'
      });
    }

    console.log('✅ Phase2 Profile API - Validation passed, saving to database', {
      userId: req.userId,
      rankings: parsed.data
    });

    const { data: profile, error } = await db.upsertProfilePhase2(req.userId!, parsed.data);
    
    if (error) {
      console.error('❌ Phase2 Profile API - Database error', {
        userId: req.userId,
        error: error.message || error,
        duration: Date.now() - startTime
      });
      return res.status(500).json({ 
        error: 'Failed to save profile',
        message: 'Database error occurred while saving your rankings'
      });
    }

    console.log('✅ Phase2 Profile API - Success', {
      userId: req.userId,
      profileId: profile?.id,
      isComplete: profile?.isComplete,
      duration: Date.now() - startTime
    });

    // Trigger automatic matching if profile is now complete
    if (profile?.isComplete) {
      try {
        // Get user's profile to determine gender
        const { data: fullProfile } = await db.getProfileByUserId(req.userId!);
        
        if (fullProfile?.gender) {
          console.log('🎯 Phase2 Profile API - Triggering automatic matching', {
            userId: req.userId,
            gender: fullProfile.gender,
            profileComplete: true
          });

          // Trigger matching asynchronously (don't wait for completion)
          matchingTriggers.onProfileCompleted(req.userId!, fullProfile.gender as 'MALE' | 'FEMALE')
            .catch(error => {
              console.error('❌ Phase2 Profile API - Matching trigger failed', {
                userId: req.userId,
                error: error.message
              });
            });
        }
      } catch (error) {
        console.error('❌ Phase2 Profile API - Failed to trigger matching', {
          userId: req.userId,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
        // Don't fail the profile completion if matching fails
      }
    }

    return res.status(200).json({ success: true, profile });
  } catch (error) {
    console.error('💥 Phase2 Profile API - Unexpected error', {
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
