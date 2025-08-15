import express, { Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { generateAccessToken, generateRefreshToken } from '../middleware/auth';
import { logger } from '../utils/logger';

const router = express.Router();
const prisma = new PrismaClient();

// Validate access code and create user
router.post('/register', [
  body('accessCode').notEmpty().withMessage('Access code is required'),
  body('email').isEmail().withMessage('Valid email is required'),
], async (req: Request, res: Response) => {
  try {
    logger.info('Registration attempt initiated');

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      logger.warn('Validation errors:', errors.array());
      return res.status(400).json({ errors: errors.array() });
    }

    const { accessCode, email } = req.body;

    // Verify access code
    const validCode = await prisma.accessCode.findUnique({
      where: { code: accessCode, isUsed: false },
      include: { communityPool: true }
    });

    if (!validCode) {
      logger.warn('Invalid access code attempt');
      return res.status(400).json({ error: 'Invalid or used access code' });
    }

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      logger.warn('Email already registered');
      return res.status(400).json({ error: 'Email already registered' });
    }

    // Create user and mark access code as used
    const user = await prisma.user.create({
      data: {
        email,
        communityPoolId: validCode.communityPoolId,
        accessCodeId: validCode.id
      }
    });

    // Mark access code as used
    await prisma.accessCode.update({
      where: { id: validCode.id },
      data: { isUsed: true, usedAt: new Date() }
    });

    const token = generateAccessToken(user.id, user.email, user.role);
    const refreshToken = generateRefreshToken(user.id);

    // Set httpOnly cookies for enhanced security
    res.cookie('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 3600000, // 1 hour
      path: '/'
    });

    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 3600000, // 7 days
      path: '/'
    });

    logger.info('New user registered successfully');

    res.status(201).json({
      message: 'Registration successful',
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        communityPool: validCode.communityPool?.name
      }
    });

  } catch (error) {
    logger.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed', details: process.env.NODE_ENV === 'development' ? error : undefined });
  }
});

// Login with email (for returning users)
router.post('/login', [
  body('email').isEmail().withMessage('Valid email is required'),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email } = req.body;

    // Look up active user by email. Using findFirst allows filtering by non-unique fields
    // like isActive without triggering Prisma's "Unknown arg" error in production.
    const user = await prisma.user.findFirst({
      where: { email, isActive: true },
      include: { communityPool: true }
    });

    if (!user) {
      return res.status(400).json({ error: 'User not found' });
    }

    const token = generateAccessToken(user.id, user.email, user.role);
    const refreshToken = generateRefreshToken(user.id);

    // Set httpOnly cookies for enhanced security
    res.cookie('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 3600000, // 1 hour
      path: '/'
    });

    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 3600000, // 7 days
      path: '/'
    });

    res.json({
      message: 'Login successful',
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        communityPool: user.communityPool?.name
      }
    });

  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Verify access code (without registration)
router.post('/verify-code', [
  body('accessCode').notEmpty().withMessage('Access code is required'),
], async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      logger.warn('Validation errors:', errors.array());
      return res.status(400).json({ valid: false, error: 'Access code is required' });
    }

    const { accessCode } = req.body;

    // Verify access code directly from database
    const validCode = await prisma.accessCode.findFirst({
      where: {
        code: accessCode.trim(),
        isUsed: false
      },
      include: { communityPool: true }
    });

    if (!validCode) {
      logger.warn('Invalid access code verification attempt');
      return res.status(400).json({
        valid: false,
        error: 'Invalid or used access code'
      });
    }

    logger.info('Access code verified successfully');

    res.json({
      valid: true,
      communityPool: validCode.communityPool?.name || 'Unknown'
    });

  } catch (error) {
    logger.error('Access code verification error:', error);
    res.status(500).json({
      valid: false,
      error: 'Server error during verification'
    });
  }
});

// Token refresh endpoint
router.post('/refresh', async (req: Request, res: Response) => {
  try {
    const refreshToken = req.cookies?.refresh_token;

    if (!refreshToken) {
      return res.status(401).json({ error: 'Refresh token required' });
    }

    // Verify refresh token
    const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET!) as { userId: string; type: string; iat: number; exp: number };
    
    if (decoded.type !== 'refresh') {
      return res.status(401).json({ error: 'Invalid token type' });
    }

    // Get user details
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId, isActive: true }
    });

    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    // Generate new tokens
    const newAccessToken = generateAccessToken(user.id, user.email, user.role);
    const newRefreshToken = generateRefreshToken(user.id);

    // Set new cookies
    res.cookie('auth_token', newAccessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 3600000, // 1 hour
      path: '/'
    });

    res.cookie('refresh_token', newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 3600000, // 7 days
      path: '/'
    });

    res.json({ message: 'Tokens refreshed successfully' });

  } catch (error) {
    logger.error('Token refresh error:', error);
    res.status(401).json({ error: 'Invalid refresh token' });
  }
});

// Logout endpoint - clear httpOnly cookies
router.post('/logout', (req: Request, res: Response) => {
  res.clearCookie('auth_token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/'
  });
  
  res.clearCookie('refresh_token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/'
  });
  
  res.json({ message: 'Logged out successfully' });
});

export default router;
