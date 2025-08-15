import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

export interface CSRFRequest extends Request {
  csrfToken?: string;
}

// Generate CSRF token
export const generateCSRFToken = (): string => {
  return crypto.randomBytes(32).toString('hex');
};

// CSRF protection middleware using double-submit cookie pattern
export const csrfProtection = (req: CSRFRequest, res: Response, next: NextFunction) => {
  // Skip CSRF protection for GET, HEAD, OPTIONS requests
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  // Check for CSRF token in header
  const csrfTokenFromHeader = req.headers['x-csrf-token'] as string;
  const csrfTokenFromCookie = req.cookies?.csrf_token;

  if (!csrfTokenFromHeader || !csrfTokenFromCookie) {
    return res.status(403).json({ error: 'CSRF token missing' });
  }

  // Verify tokens match
  if (csrfTokenFromHeader !== csrfTokenFromCookie) {
    return res.status(403).json({ error: 'CSRF token mismatch' });
  }

  next();
};

// Endpoint to get CSRF token
export const getCSRFToken = (req: Request, res: Response) => {
  const token = generateCSRFToken();
  
  // Set CSRF token as httpOnly cookie
  res.cookie('csrf_token', token, {
    httpOnly: false, // Client needs to read this for header
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 3600000, // 1 hour
    path: '/'
  });

  res.json({ csrfToken: token });
};