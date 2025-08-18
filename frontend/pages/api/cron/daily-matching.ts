import type { NextApiRequest, NextApiResponse } from 'next';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';
import { matchingTriggers } from '@/lib/matching/triggers';
import { secureLog } from '@/lib/server/sanitizeLog';

const RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const RATE_MAX = 2; // max 2 calls per hour

// Vercel cron secret for authentication
const CRON_SECRET = process.env.CRON_SECRET || 'dev-cron-secret-not-secure';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Security headers first
  securityHeadersMiddleware(req, res);
  if (corsMiddleware(req, res)) return;

  // Only POST (called by Vercel cron)
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  // Rate limiting
  if (rateLimitMiddleware(req, res, { windowMs: RATE_WINDOW_MS, max: RATE_MAX })) {
    return;
  }

  // Cron secret authentication
  const authHeader = req.headers.authorization;
  const providedSecret = authHeader?.replace('Bearer ', '') || req.body.secret;
  
  if (providedSecret !== CRON_SECRET) {
    secureLog.warn('cron.daily_matching.unauthorized', {
      hasAuth: !!authHeader,
      hasSecret: !!providedSecret,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress,
    });
    return res.status(401).json({ error: 'unauthorized' });
  }

  try {
    const startTime = Date.now();
    
    secureLog.info('cron.daily_matching.started', {
      triggeredAt: new Date().toISOString(),
    });

    // Perform daily optimization
    await matchingTriggers.performDailyOptimization();

    const duration = Date.now() - startTime;

    secureLog.info('cron.daily_matching.completed', {
      duration,
      completedAt: new Date().toISOString(),
    });

    return res.status(200).json({
      success: true,
      message: 'Daily matching optimization completed',
      duration,
      completedAt: new Date().toISOString()
    });
  } catch (error: any) {
    const duration = Date.now() - Date.now();
    
    secureLog.error('cron.daily_matching.error', {
      error: error.message,
      duration,
      failedAt: new Date().toISOString()
    });

    return res.status(500).json({
      error: 'internal_server_error',
      message: 'Daily optimization failed',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}