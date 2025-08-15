import { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';
import { supabase } from '../../../lib/server/supabase';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware } from '../../../lib/server/middleware';
import { secureLog } from '../../../lib/server/sanitizeLog';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Apply security middleware
  securityHeadersMiddleware(req, res);
  
  if (corsMiddleware(req, res)) return;
  
  // Rate limiting: 5 requests per 15 minutes for registration
  if (rateLimitMiddleware(req, res, { windowMs: 15 * 60 * 1000, max: 5 })) {
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { accessCode, email } = req.body;

    if (!accessCode || !email) {
      return res.status(400).json({ error: 'Access code and email are required' });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Valid email is required' });
    }

    secureLog.info('Registration attempt initiated');

    // Check if access code exists and is not used
    const { data: validCode, error: codeError } = await supabase
      .from('access_codes')
      .select(`
        id,
        code,
        is_used,
        community_pool_id,
        community_pools (
          id,
          name,
          location
        )
      `)
      .eq('code', accessCode)
      .eq('is_used', false)
      .single();

    if (codeError || !validCode) {
      secureLog.warn('Invalid access code during registration');
      return res.status(400).json({ error: 'Invalid or used access code' });
    }

    // Check if email already exists
    const { data: existingUser } = await supabase
      .from('users')
      .select('id')
      .eq('email', email)
      .single();

    if (existingUser) {
      secureLog.warn('Email already registered attempt');
      return res.status(400).json({ error: 'Email already registered' });
    }

    // Create user
    const { data: user, error: userError } = await supabase
      .from('users')
      .insert({
        email,
        community_pool_id: validCode.community_pool_id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select('id, email, community_pool_id')
      .single();

    if (userError || !user) {
      secureLog.error('User creation failed:', userError);
      return res.status(500).json({ error: 'Failed to create user' });
    }

    // Mark access code as used
    const { error: updateError } = await supabase
      .from('access_codes')
      .update({ is_used: true, used_at: new Date().toISOString() })
      .eq('id', validCode.id);

    if (updateError) {
      secureLog.error('Failed to mark access code as used:', updateError);
    }

    // Generate tokens
    const accessToken = jwt.sign(
      { userId: user.id, type: 'access' },
      process.env.JWT_SECRET!,
      { expiresIn: '1h' }
    );

    const refreshToken = jwt.sign(
      { userId: user.id, type: 'refresh' },
      process.env.JWT_SECRET!,
      { expiresIn: '7d' }
    );

    // Set httpOnly cookies
    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict' as const,
      path: '/'
    };

    res.setHeader('Set-Cookie', [
      `auth_token=${accessToken}; ${Object.entries({
        ...cookieOptions,
        maxAge: 3600 // 1 hour
      }).map(([k, v]) => k === 'maxAge' ? `Max-Age=${v}` : `${k}=${v}`).join('; ')}`,
      `refresh_token=${refreshToken}; ${Object.entries({
        ...cookieOptions,
        maxAge: 604800 // 7 days
      }).map(([k, v]) => k === 'maxAge' ? `Max-Age=${v}` : `${k}=${v}`).join('; ')}`
    ]);

    secureLog.info('User registered successfully');

    return res.status(201).json({
      success: true,
      message: 'Registration successful',
      user: {
        id: user.id,
        email: user.email
      }
    });

  } catch (error) {
    secureLog.error('Error in registration:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}