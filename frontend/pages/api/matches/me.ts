import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { db } from '@/lib/server/database';
import {
  corsMiddleware,
  rateLimitMiddleware,
  securityHeadersMiddleware,
} from '@/lib/server/middleware';
import { secureLog } from '@/lib/server/sanitizeLog';
import { envConfig } from '@/lib/server/envConfig';

export const config = {
  runtime: 'nodejs',
  maxDuration: 30,
};

const RATE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const RATE_MAX = 10;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  securityHeadersMiddleware(req, res);
  if (corsMiddleware(req, res)) return;

  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  if (rateLimitMiddleware(req, res, { windowMs: RATE_WINDOW_MS, max: RATE_MAX })) {
    return;
  }

  const accessToken = req.cookies['sb-access-token'];
  if (!accessToken) {
    return res.status(401).json({ error: 'unauthorized' });
  }

  const cfg = envConfig();
  const supabase = createClient(cfg.supabaseUrl!, cfg.serviceKey!, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return res.status(401).json({ error: 'unauthorized' });
  }

  const seekerId = user.id;
  const start = Date.now();
  secureLog.info('matches.fetch_start', { seekerId });

  try {
    const { data, error } = await db.getMatchesForSeeker(seekerId);
    const durationMs = Date.now() - start;
    if (error) {
      if (error.message === 'account_suspended') {
        return res.status(403).json({ code: 'account_suspended' });
      }
      secureLog.error('matches.fetch_failed', { seekerId, error: error.message, durationMs });
      return res.status(500).json({ error: 'failed_to_fetch_matches' });
    }

    secureLog.info('matches.fetch_success', { seekerId, count: data?.length ?? 0, durationMs });
    return res.status(200).json({ matches: data ?? [] });
  } catch (err: any) {
    secureLog.error('matches.fetch_error', { seekerId, error: err.message });
    return res.status(500).json({ error: 'internal_server_error' });
  }
}
