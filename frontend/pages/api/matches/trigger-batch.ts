import type { NextApiRequest, NextApiResponse } from 'next';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';
import { MatchingService } from '@/lib/matching/service';
import { secureLog } from '@/lib/server/sanitizeLog';

const RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hour  
const RATE_MAX = 5; // max 5 batch triggers per hour

// Simple API key authentication for internal/cron use
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY || 'dev-internal-key-not-secure';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Security headers first
  securityHeadersMiddleware(req, res);
  if (corsMiddleware(req, res)) return;

  // Only POST
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  // Rate limiting
  if (rateLimitMiddleware(req, res, { windowMs: RATE_WINDOW_MS, max: RATE_MAX })) {
    return;
  }

  // Internal API key authentication
  const apiKey = req.headers['x-api-key'] || req.body.apiKey;
  
  // Use constant-time comparison to prevent timing attacks
  const providedKey = String(apiKey || '');
  const expectedKey = String(INTERNAL_API_KEY);
  
  if (providedKey.length !== expectedKey.length || 
      Buffer.from(providedKey).compare(Buffer.from(expectedKey)) !== 0) {
    secureLog.warn('matches.batch_unauthorized', {
      providedKey: apiKey ? 'provided' : 'missing',
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress,
    });
    return res.status(401).json({ error: 'unauthorized' });
  }

  const { communityPoolId, matchRound, triggeredBy = 'batch' } = req.body;

  if (!communityPoolId) {
    return res.status(400).json({ 
      error: 'validation_error',
      message: 'communityPoolId is required'
    });
  }

  try {
    const matchingService = new MatchingService();
    const finalMatchRound = matchRound || Math.floor(Date.now() / 1000); // Use timestamp if not provided

    // Generate batch matches for all eligible seekers
    await matchingService.generateBatchMatches(communityPoolId, finalMatchRound);

    secureLog.info('matches.batch_completed', {
      communityPoolId,
      matchRound: finalMatchRound,
      triggeredBy,
    });

    return res.status(200).json({
      success: true,
      message: 'Batch match generation completed',
      communityPoolId,
      matchRound: finalMatchRound,
      processedAt: new Date().toISOString()
    });
  } catch (error: unknown) {
    secureLog.error('matches.batch_error', {
      communityPoolId,
      matchRound,
      error: String(error),
    });

    return res.status(500).json({ 
      error: 'internal_server_error',
      message: 'Batch match generation failed',
      details: process.env.NODE_ENV === 'development' ? String(error) : undefined
    });
  }
}