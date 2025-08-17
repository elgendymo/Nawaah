import type { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { db } from '@/lib/server/database';
import type { AuthenticatedRequest } from '@/lib/server/middleware';
import { authMiddleware, corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';

export default async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  securityHeadersMiddleware(req, res);
  if (corsMiddleware(req, res)) return;
  if (rateLimitMiddleware(req, res, { windowMs: 15 * 60 * 1000, max: 200 })) return;

  const authFailed = await authMiddleware(req, res);
  if (authFailed) return;

  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { data: profile, error } = await db.getProfileByUserId(req.userId!);
  if (error) return res.status(500).json({ error: 'Failed to fetch status' });

  const status = {
    hasProfile: !!profile,
    isComplete: !!profile?.isComplete,
    completedAt: profile?.completedAt ?? undefined,
    name: profile ? `${profile.firstName || ''} ${profile.lastName || ''}`.trim() : undefined,
  };

  return res.status(200).json(status);
}
