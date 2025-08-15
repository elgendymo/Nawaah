import { NextApiRequest, NextApiResponse } from 'next';
import { db, isDatabaseConfigured } from '@/lib/server/database';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';
import { secureLog } from '@/lib/server/sanitizeLog';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Apply security middleware
  securityHeadersMiddleware(req, res);
  
  if (corsMiddleware(req, res)) return;
  
  // Rate limiting: 10 requests per 15 minutes
  if (rateLimitMiddleware(req, res, { windowMs: 15 * 60 * 1000, max: 10 })) {
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { accessCode } = req.body;

    if (!accessCode) {
      return res.status(400).json({ error: 'Access code is required' });
    }

    // Check if database is properly configured
    if (!isDatabaseConfigured()) {
      console.error('Database is not configured - cannot verify access code');
      return res.status(500).json({
        error: 'Database configuration error. Please contact support.'
      });
    }

    secureLog.info('Access code verification attempt');

    // Check if access code exists and is not used
    const { data: validCode, error } = await db.getAccessCode(accessCode);

    if (error || !validCode) {
      secureLog.warn('Invalid access code verification attempt');
      return res.status(400).json({ error: 'Invalid or used access code' });
    }

    secureLog.info('Access code verified successfully');

    return res.status(200).json({
      valid: true,
      communityPool: validCode.community_pools.name,
      poolDetails: {
        id: validCode.community_pools.id,
        name: validCode.community_pools.name,
        location: validCode.community_pools.location,
        description: validCode.community_pools.description
      }
    });

  } catch (error) {
    secureLog.error('Error in access code verification:', error);

    // Provide different error messages based on the error type
    if (error instanceof Error) {
      if (error.message.includes('database') || error.message.includes('SQLITE')) {
        return res.status(500).json({
          error: 'Database connection error. Please try again later.'
        });
      }
    }

    return res.status(500).json({ error: 'Internal server error' });
  }
}