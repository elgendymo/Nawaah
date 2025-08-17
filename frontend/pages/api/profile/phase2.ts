import type { NextApiResponse } from 'next';
import type { AuthenticatedRequest } from '@/lib/server/middleware';
import { authMiddleware, corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';
import { z } from 'zod';
import { db } from '@/lib/server/database';

const Phase2Schema = z.object({
  deenRank: z.number().int().min(1).max(5),
  familyRank: z.number().int().min(1).max(5),
  careerRank: z.number().int().min(1).max(5),
  financialStabilityRank: z.number().int().min(1).max(5),
  lifestyleRank: z.number().int().min(1).max(5),
});

export default async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  securityHeadersMiddleware(req, res);
  if (corsMiddleware(req, res)) return;
  if (rateLimitMiddleware(req, res, { windowMs: 15 * 60 * 1000, max: 50 })) return;

  const authFailed = await authMiddleware(req, res);
  if (authFailed) return;

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const parsed = Phase2Schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'validation_error', details: parsed.error.flatten() });
  }

  const { data: profile, error } = await db.upsertProfilePhase2(req.userId!, parsed.data);
  if (error) return res.status(500).json({ error: 'Failed to save profile' });

  return res.status(200).json({ success: true, profile });
}

