import type { NextApiResponse } from 'next';
import { authMiddleware, corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware, AuthenticatedRequest } from '@/lib/server/middleware';
import { MatchingService } from '@/lib/matching/service';
import { secureLog } from '@/lib/server/sanitizeLog';

const RATE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const RATE_MAX = 10; // max requests per window

export default async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  // Security headers first
  securityHeadersMiddleware(req, res);
  if (corsMiddleware(req, res)) return;

  // Only GET
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  // Rate limiting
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
    
    // Generate match preview (does not persist to database)
    const matches = await matchingService.generateMatchPreview(userId);

    secureLog.info('matches.preview_generated', {
      userId,
      matchCount: matches.length,
    });

    return res.status(200).json({
      success: true,
      matches: matches.map(match => ({
        id: match.user.id,
        age: match.user.age,
        city: match.user.city,
        educationLevel: match.user.educationLevel,
        prayerFrequency: match.user.prayerFrequency,
        deenRank: match.user.deenRank,
        familyRank: match.user.familyRank,
        careerRank: match.user.careerRank,
        financialStabilityRank: match.user.financialStabilityRank,
        lifestyleRank: match.user.lifestyleRank,
        compatibilityScore: match.pct,
        reasons: match.reasons || [],
        label: match.label
      })),
      metadata: {
        generatedAt: new Date().toISOString(),
        algorithmVersion: '2.0'
      }
    });
  } catch (error: unknown) {
    secureLog.error('matches.preview_error', {
      userId,
      error: String(error),
    });

    if (String(error).includes('incomplete')) {
      return res.status(400).json({
        error: 'profile_incomplete',
        message: 'Please complete your profile before viewing matches'
      });
    }

    return res.status(500).json({ 
      error: 'internal_server_error',
      message: 'Unable to generate matches at this time'
    });
  }
}