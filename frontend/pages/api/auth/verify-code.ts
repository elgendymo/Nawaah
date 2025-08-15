import { NextApiRequest, NextApiResponse } from 'next';
import { supabase } from '../../../lib/server/supabase';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware } from '../../../lib/server/middleware';
import { secureLog } from '../../../lib/server/sanitizeLog';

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

    secureLog.info('Access code verification attempt');

    // Check if access code exists and is not used
    const { data: validCode, error } = await supabase
      .from('access_codes')
      .select(`
        id,
        code,
        is_used,
        community_pools (
          id,
          name,
          location,
          description
        )
      `)
      .eq('code', accessCode)
      .eq('is_used', false)
      .single();

    if (error || !validCode) {
      secureLog.warn('Invalid access code verification attempt');
      return res.status(400).json({ error: 'Invalid or used access code' });
    }

    secureLog.info('Access code verified successfully');

    return res.status(200).json({
      success: true,
      message: 'Access code verified',
      communityPool: validCode.community_pools
    });

  } catch (error) {
    secureLog.error('Error in access code verification:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}