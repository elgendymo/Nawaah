import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { db } from '@/lib/server/database';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';
import { envConfig } from '@/lib/server/envConfig';

const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX = 5;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  securityHeadersMiddleware(req, res);
  if (corsMiddleware(req, res)) return;

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  if (rateLimitMiddleware(req, res, { windowMs: RATE_WINDOW_MS, max: RATE_MAX })) {
    return;
  }

  const accessToken = req.cookies['sb-access-token'];
  if (!accessToken) return res.status(401).json({ error: 'unauthorized' });

  const cfg = envConfig();
  const supabase = createClient(cfg.supabaseUrl!, cfg.serviceKey!, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return res.status(401).json({ error: 'unauthorized' });

  const requester = await db.getUserById(user.id);
  if (requester.error || !requester.data || !['ORGANIZER', 'ADMIN'].includes(requester.data.role || '')) {
    return res.status(403).json({ error: 'forbidden' });
  }

  const { userId, suspend } = req.body as { userId: string; suspend: boolean };
  if (!userId || typeof suspend !== 'boolean') {
    return res.status(400).json({ error: 'invalid_request' });
  }

  const result = await db.setUserActiveStatus!(userId, !suspend);
  if (result.error) {
    return res.status(500).json({ error: 'failed_to_update' });
  }

  return res.status(200).json({ ok: true, isActive: result.data?.isActive });
}
