import type { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';
import { db } from '@/lib/server/database';
import {
  corsMiddleware,
  rateLimitMiddleware,
  securityHeadersMiddleware,
} from '@/lib/server/middleware';
import { envConfig } from '@/lib/server/envConfig';

interface MeResponse {
  user: { id: string; email: string; isActive: boolean };
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<MeResponse | { error: string }>
) {
  securityHeadersMiddleware(req, res);
  if (corsMiddleware(req, res)) return;

  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  if (rateLimitMiddleware(req, res, { windowMs: 5 * 60 * 1000, max: 20 })) {
    return;
  }

  const token = req.cookies['auth_token'];
  if (!token) {
    return res.status(401).json({ error: 'unauthorized' });
  }

  try {
    const cfg = envConfig();
    const jwtSecret = cfg.jwtSecret;
    if (!jwtSecret) {
      return res.status(500).json({ error: 'jwt_not_configured' });
    }

    const decoded = jwt.verify(token, jwtSecret) as { userId: string; type: string };
    if (decoded.type !== 'access') {
      return res.status(401).json({ error: 'unauthorized' });
    }

    const { data, error } = await db.getUserById(decoded.userId);
    if (error || !data) {
      return res.status(500).json({ error: 'failed_to_fetch_user' });
    }

    const isActive = (data as any).is_active !== 0 && (data as any).is_active !== false;

    return res.status(200).json({
      user: {
        id: String(data.id),
        email: data.email,
        isActive,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'internal_server_error' });
  }
}

