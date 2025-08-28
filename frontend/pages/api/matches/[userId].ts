import type { NextApiResponse } from 'next';
import { db } from '@/lib/server/database';
import {
  authMiddleware,
  corsMiddleware,
  rateLimitMiddleware,
  securityHeadersMiddleware,
  AuthenticatedRequest,
} from '@/lib/server/middleware';
import { secureLog } from '@/lib/server/sanitizeLog';

const RATE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const RATE_MAX = 10;

export default async function handler(
  req: AuthenticatedRequest,
  res: NextApiResponse
) {
  securityHeadersMiddleware(req, res);
  if (corsMiddleware(req, res)) return;

  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  if (rateLimitMiddleware(req, res, { windowMs: RATE_WINDOW_MS, max: RATE_MAX })) {
    return;
  }

  const authResult = await authMiddleware(req, res);
  if (authResult) return;

  const { userId } = req.query;
  if (!userId || Array.isArray(userId)) {
    return res.status(400).json({ error: 'invalid_user_id' });
  }

  if (req.userId !== userId) {
    return res.status(403).json({ error: 'forbidden' });
  }

  try {
    const { data, error } = await db.getMatchesForSeeker(userId);
    if (error) {
      secureLog.error('matches.fetch_failed', { userId, error: error.message });
      return res.status(500).json({ error: 'failed_to_fetch_matches' });
    }

    return res.status(200).json({ matches: data ?? [] });
  } catch (err: any) {
    secureLog.error('matches.fetch_error', { userId, error: err.message });
    return res.status(500).json({ error: 'internal_server_error' });
  }
}
