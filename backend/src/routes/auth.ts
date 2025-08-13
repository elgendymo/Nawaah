import express, { Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { PrismaClient } from '@prisma/client';
import { generateAccessToken } from '../middleware/auth';
import { logger } from '../utils/logger';

const router = express.Router();
const prisma = new PrismaClient();

// Validate access code and create user
router.post('/register', [
  body('accessCode').notEmpty().withMessage('Access code is required'),
  body('email').isEmail().withMessage('Valid email is required'),
], async (req: Request, res: Response) => {
  try {
    logger.info('Registration attempt:', { body: req.body, headers: req.headers });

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
      logger.warn('Invalid access code attempt:', { accessCode, email });
      return res.status(400).json({ error: 'Invalid or used access code' });
    }

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      logger.warn('Email already registered:', { email });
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

    logger.info(`New user registered: ${user.id} in community ${validCode.communityPool?.name}`);

    res.status(201).json({
      message: 'Registration successful',
      token,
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

    res.json({
      message: 'Login successful',
      token,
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
      logger.warn('Invalid access code attempt:', { accessCode });
      return res.status(400).json({
        valid: false,
        error: 'Invalid or used access code'
      });
    }

    logger.info('Valid access code verified:', {
      accessCode,
      communityPool: validCode.communityPool?.name
    });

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

export default router;
