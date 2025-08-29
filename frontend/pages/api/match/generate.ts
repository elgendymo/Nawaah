import type { NextApiResponse } from 'next';
import { authMiddleware, corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware, AuthenticatedRequest } from '@/lib/server/middleware';
import { MatchingService } from '@/lib/matching/service';
import { secureLog } from '@/lib/server/sanitizeLog';

const RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const RATE_MAX = 5; // max 5 batch triggers per hour

export default async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  securityHeadersMiddleware(req, res);
  if (corsMiddleware(req, res)) return;

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  if (rateLimitMiddleware(req, res, { windowMs: RATE_WINDOW_MS, max: RATE_MAX })) {
    return;
  }

  const authResult = await authMiddleware(req, res);
  if (authResult) return;

  const user = req.user;
  if (!user || (user.role !== 'ADMIN' && user.role !== 'ORGANIZER')) {
    return res.status(403).json({ error: 'forbidden' });
  }

  const poolId = String(req.query.pool || '');
  const roundParam = req.query.round ? parseInt(String(req.query.round), 10) : undefined;

  if (!poolId) {
    return res.status(400).json({ error: 'pool_required' });
  }

  const matchRound = roundParam || Math.floor(Date.now() / 1000);

  try {
    const svc = new MatchingService();
    const { attempted, persisted } = await svc.generateBatchMatches(poolId, matchRound);

    secureLog.info('match.batch_generated', {
      poolId,
      round: matchRound,
      attempted,
      persisted,
      triggeredBy: user.id,
    });

    return res.status(200).json({
      success: true,
      poolId,
      round: matchRound,
      attempted,
      persisted,
      generatedAt: new Date().toISOString(),
    });
  } catch (error: unknown) {
    secureLog.error('match.batch_error', { poolId, round: matchRound, error: String(error) });
    return res.status(500).json({ error: 'internal_server_error' });
  }
}
