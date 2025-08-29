import type { NextApiResponse } from 'next';
import { authMiddleware, corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware, AuthenticatedRequest } from '@/lib/server/middleware';
import { scoreComparator } from '@/lib/matching/score-comparator';
import { secureLog } from '@/lib/server/sanitizeLog';

const RATE_WINDOW_MS = 30 * 60 * 1000; // 30 minutes
const RATE_MAX = 5; // max 5 score comparisons per 30 minutes

export default async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  // Security headers first
  securityHeadersMiddleware(req, res);
  if (corsMiddleware(req, res)) return;

  // Only POST
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  // Rate limiting (conservative for score comparison)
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
    const result = await scoreComparator.compareAndUpdateMatches(userId);

    secureLog.info('matches.score_comparison.completed', {
      userId,
      hasSignificantUpdates: result.hasSignificantUpdates,
      comparisons: result.comparisons.length,
      updatedMatches: result.updatedMatches,
    });

    return res.status(200).json({
      success: true,
      message: result.hasSignificantUpdates 
        ? 'Some of your matches have improved compatibility scores!'
        : 'Your match scores are up to date',
      hasSignificantUpdates: result.hasSignificantUpdates,
      totalComparisons: result.comparisons.length,
      updatedMatches: result.updatedMatches,
      improvements: result.comparisons
        .filter(c => c.isImprovement && c.isSignificantChange)
        .map(c => ({
          candidateId: c.candidateId,
          oldScore: c.oldScore,
          newScore: c.newScore,
          improvement: c.scoreDelta
        })),
      processedAt: new Date().toISOString()
    });
  } catch (error: unknown) {
    secureLog.error('matches.score_comparison.error', {
      userId,
      error: String(error),
    });

    if (String(error).includes('incomplete')) {
      return res.status(400).json({
        error: 'profile_incomplete',
        message: 'Please complete your profile before comparing match scores'
      });
    }

    return res.status(500).json({ 
      error: 'internal_server_error',
      message: 'Unable to compare match scores at this time'
    });
  }
}