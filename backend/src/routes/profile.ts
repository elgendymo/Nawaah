import express, { Response } from 'express';
import { body, validationResult } from 'express-validator';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { logger } from '../utils/logger';
import { MatchingEngine } from '../services/MatchingEngine';

const router = express.Router();
const prisma = new PrismaClient();

// Get current user's profile
router.get('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const profile = await prisma.profile.findUnique({
      where: { userId: req.user!.id }
    });

    res.json({ profile });
  } catch (error) {
    logger.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// Create/update profile - Phase 1 (Core Filtering)
router.post('/phase1', authenticateToken, [
  body('firstName').trim().isLength({ min: 1 }).withMessage('First name is required'),
  body('lastName').trim().isLength({ min: 1 }).withMessage('Last name is required'),
  body('age').isInt({ min: 18, max: 65 }).withMessage('Age must be between 18 and 65'),
  body('gender').isIn(['MALE', 'FEMALE']).withMessage('Gender is required'),
  body('city').trim().isLength({ min: 1 }).withMessage('City is required'),
  body('willingToRelocate').isIn(['YES', 'NO', 'WITHIN_CITY', 'WITHIN_COUNTRY']).withMessage('Relocation preference is required'),
  body('prayerFrequency').isIn(['FIVE_TIMES_DAILY', 'REGULARLY', 'SOMETIMES', 'RARELY']).withMessage('Prayer frequency is required'),
  body('hijabView').isIn(['OBLIGATORY', 'RECOMMENDED', 'PERSONAL_CHOICE', 'UNIMPORTANT']).withMessage('Hijab view is required'),
  body('educationLevel').isIn(['HIGH_SCHOOL', 'BACHELORS', 'MASTERS', 'PHD', 'VOCATIONAL', 'OTHER']).withMessage('Education level is required'),
  body('smokingView').isIn(['NEVER', 'SOCIALLY', 'REGULARLY', 'NO_PREFERENCE']).withMessage('Smoking view is required'),
  body('hasChildren').isBoolean().withMessage('Has children must be true or false'),
  body('wantsChildren').isBoolean().withMessage('Wants children must be true or false'),
], async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      firstName, lastName, age, gender, city, bio,
      willingToRelocate, prayerFrequency, hijabView,
      educationLevel, smokingView, hasChildren, wantsChildren
    } = req.body;

    const profileData = {
      firstName,
      lastName,
      age: parseInt(age, 10),
      gender,
      city,
      bio,
      willingToRelocate,
      prayerFrequency,
      hijabView,
      educationLevel,
      smokingView,
      hasChildren: hasChildren === 'true' || hasChildren === true,
      wantsChildren: wantsChildren === 'true' || wantsChildren === true,
    };

    const profile = await prisma.profile.upsert({
      where: { userId: req.user!.id },
      update: profileData,
      create: {
        userId: req.user!.id,
        ...profileData,
        // Initialize rankings with defaults
        deenRank: 1,
        familyRank: 2,
        careerRank: 3,
        financialStabilityRank: 4,
        lifestyleRank: 5
      }
    });

    logger.info(`Profile Phase 1 completed for user: ${req.user!.id}`);

    res.json({
      message: 'Phase 1 profile saved successfully',
      profile
    });

  } catch (error) {
    logger.error('Profile Phase 1 error:', error);
    res.status(500).json({ error: 'Failed to save profile' });
  }
});

// Complete profile - Phase 2 (Value Rankings)
router.post('/phase2', authenticateToken, [
  body('deenRank').isInt({ min: 1, max: 5 }).withMessage('Deen rank must be 1-5'),
  body('familyRank').isInt({ min: 1, max: 5 }).withMessage('Family rank must be 1-5'),
  body('careerRank').isInt({ min: 1, max: 5 }).withMessage('Career rank must be 1-5'),
  body('financialStabilityRank').isInt({ min: 1, max: 5 }).withMessage('Financial stability rank must be 1-5'),
  body('lifestyleRank').isInt({ min: 1, max: 5 }).withMessage('Lifestyle rank must be 1-5'),
], async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { deenRank, familyRank, careerRank, financialStabilityRank, lifestyleRank } = req.body;

    // Validate that all ranks are unique
    const ranks = [deenRank, familyRank, careerRank, financialStabilityRank, lifestyleRank];
    const uniqueRanks = new Set(ranks);

    if (uniqueRanks.size !== 5) {
      return res.status(400).json({ error: 'All values must have unique rankings (1-5)' });
    }

    const profile = await prisma.profile.update({
      where: { userId: req.user!.id },
      data: {
        deenRank,
        familyRank,
        careerRank,
        financialStabilityRank,
        lifestyleRank,
        isComplete: true,
        completedAt: new Date()
      }
    });

    logger.info(`Profile completed for user: ${req.user!.id}`);

    // Trigger matching asynchronously so new profiles receive matches
    const engine = new MatchingEngine(prisma);
    engine.runWeeklyMatching().catch(err => logger.error('Matching trigger failed', err));

    res.json({
      message: 'Profile completed successfully',
      profile
    });

  } catch (error) {
    logger.error('Profile Phase 2 error:', error);
    res.status(500).json({ error: 'Failed to complete profile' });
  }
});

// Get profile completion status
router.get('/status', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const profile = await prisma.profile.findUnique({
      where: { userId: req.user!.id },
      select: {
        isComplete: true,
        completedAt: true,
        firstName: true,
        lastName: true
      }
    });

    res.json({
      hasProfile: !!profile,
      isComplete: profile?.isComplete || false,
      completedAt: profile?.completedAt,
      name: profile ? `${profile.firstName} ${profile.lastName}` : null
    });

  } catch (error) {
    logger.error('Profile status error:', error);
    res.status(500).json({ error: 'Failed to get profile status' });
  }
});

export default router;
