import { NextApiResponse } from 'next';
import { supabase } from '@/lib/server/supabase';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware, AuthenticatedRequest, authMiddleware } from '@/lib/server/middleware';
import { secureLog } from '@/lib/server/sanitizeLog';

export default async function handler(req: AuthenticatedRequest, res: NextApiResponse) {
  // Apply security middleware
  securityHeadersMiddleware(req, res);
  
  if (corsMiddleware(req, res)) return;
  
  // Rate limiting: 100 requests per 15 minutes for profile
  if (rateLimitMiddleware(req, res, { windowMs: 15 * 60 * 1000, max: 100 })) {
    return;
  }

  // Authenticate user
  const authResult = await authMiddleware(req, res);
  if (authResult) return; // Authentication failed

  if (req.method === 'GET') {
    try {
      // Check if Supabase is configured before using it
      if (!supabase) {
        console.error('Supabase not configured - cannot fetch profile');
        return res.status(500).json({ error: 'Database configuration error' });
      }

      const { data: profile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', req.userId)
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows found
        secureLog.error('Error fetching profile:', error);
        return res.status(500).json({ error: 'Failed to fetch profile' });
      }

      return res.status(200).json({
        success: true,
        profile: profile || null
      });

    } catch (error) {
      secureLog.error('Error in profile fetch:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  res.setHeader('Allow', ['GET']);
  return res.status(405).json({ error: 'Method not allowed' });
}