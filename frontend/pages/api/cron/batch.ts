import type { NextApiRequest, NextApiResponse } from 'next';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';
import { secureLog } from '@/lib/server/sanitizeLog';
import { MatchingService } from '@/lib/matching/service';
import { DatabaseFactory } from '@/lib/server/database';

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
    secureLog.warn('cron.batch.unauthorized', {
      hasAuth: !!authHeader,
      hasSecret: !!providedSecret,
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress,
    });
    return res.status(401).json({ error: 'unauthorized' });
  }

  try {
    const startTime = Date.now();

    secureLog.info('cron.batch.started', {
      triggeredAt: new Date().toISOString(),
    });

    const db = DatabaseFactory.createClient();
    const svc = new MatchingService();

    const poolsRes = await db.getAllCommunityPools?.();
    const pools = poolsRes?.data ?? [];

    let attempted = 0;
    let persisted = 0;
    const round = Math.floor(Date.now() / 1000);

    for (const pool of pools) {
      try {
        const result = await svc.generateBatchMatches(pool.id, round);
        attempted += result.attempted;
        persisted += result.persisted;
      } catch (err: any) {
        secureLog.error('cron.batch.pool_error', { poolId: pool.id, error: String(err) });
      }
    }

    const duration = Date.now() - startTime;

    secureLog.info('cron.batch.completed', {
      duration,
      round,
      pools: pools.length,
      attempted,
      persisted,
    });

    return res.status(200).json({
      success: true,
      round,
      attempted,
      persisted,
      duration,
      completedAt: new Date().toISOString()
    });
  } catch (error: unknown) {
    const duration = Date.now() - Date.now();

    secureLog.error('cron.batch.error', {
      error: String(error),
      duration,
      failedAt: new Date().toISOString()
    });

    return res.status(500).json({
      error: 'internal_server_error',
      message: 'Batch generation failed',
      details: process.env.NODE_ENV === 'development' ? String(error) : undefined
    });
  }
}