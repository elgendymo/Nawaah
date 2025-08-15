import { NextApiRequest, NextApiResponse } from 'next';
import { corsMiddleware, securityHeadersMiddleware } from '../../../lib/server/middleware';
import { secureLog } from '../../../lib/server/sanitizeLog';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Apply security middleware
  securityHeadersMiddleware(req, res);
  
  if (corsMiddleware(req, res)) return;

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Clear httpOnly cookies by setting them to expire immediately
    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict' as const,
      path: '/',
      maxAge: 0
    };

    res.setHeader('Set-Cookie', [
      `auth_token=; ${Object.entries(cookieOptions)
        .map(([k, v]) => k === 'maxAge' ? `Max-Age=${v}` : `${k}=${v}`)
        .join('; ')}`,
      `refresh_token=; ${Object.entries(cookieOptions)
        .map(([k, v]) => k === 'maxAge' ? `Max-Age=${v}` : `${k}=${v}`)
        .join('; ')}`
    ]);

    secureLog.info('User logged out successfully');

    return res.status(200).json({
      success: true,
      message: 'Logout successful'
    });

  } catch (error) {
    secureLog.error('Error in logout:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}