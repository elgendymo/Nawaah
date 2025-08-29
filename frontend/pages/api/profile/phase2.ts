import type { NextApiResponse } from 'next';
import { z } from 'zod';
import { db } from '@/lib/server/database';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware, authMiddleware, AuthenticatedRequest } from '@/lib/server/middleware';
import { MatchingService } from '@/lib/matching/service';
import { secureLog } from '@/lib/server/sanitizeLog';

export const config = {
  runtime: 'nodejs',
  maxDuration: 30,
};

const Phase2Schema = z.object({
  deenRank: z.number().int().min(1).max(5),
  familyRank: z.number().int().min(1).max(5),
  careerRank: z.number().int().min(1).max(5),
  financialStabilityRank: z.number().int().min(1).max(5),
  lifestyleRank: z.number().int().min(1).max(5),
});

export default async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  const startTime = Date.now();
  secureLog.info('📝 Phase2 Profile API - Request started', {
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
      secureLog.info('❌ Phase2 Profile API - CORS failed');
      return;
    }

    // Rate limiting
    if (rateLimitMiddleware(req, res, {windowMs: 15 * 60 * 1000, max: 100})) {
      secureLog.info('⚠️ Phase2 Profile API - Rate limit exceeded for user:', req.userId);
      return;
    }

    // Authenticate user
    const authResult = await authMiddleware(req, res);
    if (authResult) {
      secureLog.info('🔒 Phase2 Profile API - Authentication failed');
      return;
    }

    if (req.method !== 'POST') {
      secureLog.info('❌ Phase2 Profile API - Invalid method:', req.method);
      res.setHeader('Allow', ['POST']);
      return res.status(405).json({ error: 'Method not allowed' });
    }

    secureLog.info('🔍 Phase2 Profile API - Validating payload', {
      userId: req.userId,
      payloadKeys: Object.keys(req.body || {}),
      payload: req.body
    });

    // Validate that all ranks are unique
    const ranks = [req.body?.deenRank, req.body?.familyRank, req.body?.careerRank, req.body?.financialStabilityRank, req.body?.lifestyleRank];
    const uniqueRanks = new Set(ranks.filter(r => r !== undefined));
    
    if (ranks.length === 5 && uniqueRanks.size !== 5) {
      secureLog.error('❌ Phase2 Profile API - Duplicate ranks detected', {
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
      secureLog.error('❌ Phase2 Profile API - Validation failed', {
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

    secureLog.info('✅ Phase2 Profile API - Validation passed, saving to database', {
      userId: req.userId,
      rankings: parsed.data
    });

    const { data: profile, error } = await db.upsertProfilePhase2(req.userId!, parsed.data);
    
    if (error) {
      secureLog.error('❌ Phase2 Profile API - Database error', {
        userId: req.userId,
        error: error.message || error,
        duration: Date.now() - startTime
      });
      return res.status(500).json({ 
        error: 'Failed to save profile',
        message: 'Database error occurred while saving your rankings'
      });
    }

    secureLog.info('✅ Phase2 Profile API - Success', {
      userId: req.userId,
      profileId: profile?.id,
      isComplete: profile?.isComplete,
      duration: Date.now() - startTime
    });

    // Trigger automatic matching if profile is now complete
    if (profile?.isComplete) {
      try {
        const { data: poolId } = await db.getUserCommunityPool(req.userId!);
        const { data: maxRound } = await db.getMaxMatchRound(req.userId!);
        const nextRound = (maxRound || 0) + 1;

        const svc = new MatchingService();
        await svc.generateMatches(req.userId!, nextRound, 'profile_complete');

        secureLog.info('profile.matching_triggered', {
          seekerId: req.userId,
          poolId,
          round: nextRound,
        });
      } catch (error: any) {
        secureLog.warn('profile.matching_failed', {
          seekerId: req.userId,
          error: error.message,
        });
        // Don't fail the profile completion if matching fails
      }
    }

    return res.status(200).json({ success: true, profile });
  } catch (error) {
    secureLog.error('💥 Phase2 Profile API - Unexpected error', {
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
