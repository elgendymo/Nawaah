import type { NextApiResponse } from 'next';
import { z } from 'zod';
import { db } from '@/lib/server/database';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware, authMiddleware, AuthenticatedRequest } from '@/lib/server/middleware';

const Phase2Schema = z.object({
  deenRank: z.number().int().min(1).max(5),
  familyRank: z.number().int().min(1).max(5),
  careerRank: z.number().int().min(1).max(5),
  financialStabilityRank: z.number().int().min(1).max(5),
  lifestyleRank: z.number().int().min(1).max(5),
});

export default async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  // Apply security middleware
  securityHeadersMiddleware(req, res);

  if (corsMiddleware(req, res)) return;

  // Rate limiting
  if (rateLimitMiddleware(req, res, {windowMs: 15 * 60 * 1000, max: 100})) {
    return;
  }

  // Authenticate user
  const authResult = await authMiddleware(req, res);
  if (authResult) return; // Authentication failed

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
