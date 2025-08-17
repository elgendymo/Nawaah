import type { NextApiResponse } from 'next';
import { z } from 'zod';
import { db } from '@/lib/server/database';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware, authMiddleware, AuthenticatedRequest } from '@/lib/server/middleware';

const Phase1Schema = z.object({
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  age: z.number().int().min(18).max(100),
  gender: z.string().trim(),
  city: z.string().trim().optional(),
  bio: z.string().trim().optional(),
  willingToRelocate: z.string().optional(),
  prayerFrequency: z.string().optional(),
  hijabView: z.string().optional(),
  educationLevel: z.string().optional(),
  smokingView: z.string().optional(),
  hasChildren: z.boolean().optional(),
  wantsChildren: z.boolean().optional(),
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

  const parsed = Phase1Schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'validation_error', details: parsed.error.flatten() });
  }

  const { data: profile, error } = await db.upsertProfilePhase1(req.userId!, parsed.data);
  if (error) return res.status(500).json({ error: 'Failed to save profile' });

  return res.status(200).json({ success: true, profile });
}
