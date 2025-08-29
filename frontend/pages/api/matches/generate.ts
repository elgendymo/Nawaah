import type { NextApiResponse } from 'next';
import { authMiddleware, corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware, AuthenticatedRequest } from '@/lib/server/middleware';
import { MatchingService } from '@/lib/matching/service';
import { secureLog } from '@/lib/server/sanitizeLog';

const RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const RATE_MAX = 3; // max 3 match generations per hour

export default async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  // Security headers first
  securityHeadersMiddleware(req, res);
  if (corsMiddleware(req, res)) return;

  // Only POST
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  // Rate limiting (stricter for match generation)
  if (rateLimitMiddleware(req, res, { windowMs: RATE_WINDOW_MS, max: RATE_MAX })) {
    return;
  }

  // Authentication required
  const authResult = await authMiddleware(req, res);
  if (authResult) return;

  const userId = req.userId;
  if (!userId) {
    return res.status(401).json({ error: 'unauthorized' });
  }

  try {
    const matchingService = new MatchingService();
    
    // Get current match round
    const { db } = matchingService as any;
    const maxRoundRes = await db.getMaxMatchRound(userId);
    const { data: maxRound } = maxRoundRes || { data: 0 };
    const nextRound = (maxRound || 0) + 1;

    // Generate and persist matches
    await matchingService.generateMatches(userId, nextRound, 'manual');

    secureLog.info('matches.generated', {
      userId,
      matchRound: nextRound,
      triggeredBy: 'manual',
    });

    return res.status(200).json({
      success: true,
      message: 'New matches generated successfully',
      matchRound: nextRound,
      generatedAt: new Date().toISOString()
    });
  } catch (error: unknown) {
    secureLog.error('matches.generation_error', {
      userId,
      error: String(error),
    });

    if (String(error).includes('incomplete')) {
      return res.status(400).json({
        error: 'profile_incomplete',
        message: 'Please complete your profile before generating matches'
      });
    }

    return res.status(500).json({ 
      error: 'internal_server_error',
      message: 'Unable to generate matches at this time'
    });
  }
}