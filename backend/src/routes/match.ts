import express, { Response } from 'express';
import { body, validationResult } from 'express-validator';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { logger } from '../utils/logger';

const router = express.Router();
const prisma = new PrismaClient();

// Define the enums as const objects instead of types so they can be used as values
const Gender = {
  MALE: 'MALE' as const,
  FEMALE: 'FEMALE' as const
} as const;

const MatchStatus = {
  PENDING: 'PENDING' as const,
  ACTIVE: 'ACTIVE' as const,
  EXPIRED: 'EXPIRED' as const,
  PENDING_REVIEW: 'PENDING_REVIEW' as const,
  INTEREST_SHOWN: 'INTEREST_SHOWN' as const,
  DECLINED: 'DECLINED' as const
} as const;

const DecisionType = {
  INTERESTED: 'INTERESTED' as const,
  NOT_INTERESTED: 'NOT_INTERESTED' as const,
  DECLINED: 'DECLINED' as const
} as const;

type GenderType = typeof Gender[keyof typeof Gender];
type MatchStatusType = typeof MatchStatus[keyof typeof MatchStatus];
type DecisionTypeType = typeof DecisionType[keyof typeof DecisionType];

// Get current user's pending matches
router.get('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { profile: true }
    });

    if (!user?.profile) {
      return res.status(400).json({ error: 'Profile not found' });
    }

    // Only female seekers can view their matches
    if (user.profile.gender !== Gender.FEMALE) {
      return res.status(403).json({ error: 'Only female users can view matches' });
    }

    const matches = await prisma.match.findMany({
      where: {
        seekerId: req.user!.id,
        status: MatchStatus.PENDING_REVIEW
      },
      include: {
        candidate: {
          include: { profile: true }
        }
      },
      orderBy: { compatibilityScore: 'asc' } // Best matches first
    });

    // Format candidate profiles (basic info only, no sensitive data)
    const formattedMatches = matches.map((match: typeof matches[0]) => ({
      id: match.id,
      compatibilityScore: match.compatibilityScore,
      candidate: {
        firstName: match.candidate.profile?.firstName,
        age: match.candidate.profile?.age,
        city: match.candidate.profile?.city,
        educationLevel: match.candidate.profile?.educationLevel,
        bio: match.candidate.profile?.bio,
        // Core values for display
        values: {
          deen: match.candidate.profile?.deenRank,
          family: match.candidate.profile?.familyRank,
          career: match.candidate.profile?.careerRank,
          financialStability: match.candidate.profile?.financialStabilityRank,
          lifestyle: match.candidate.profile?.lifestyleRank
        }
      },
      createdAt: match.createdAt
    }));

    res.json({ matches: formattedMatches });

  } catch (error) {
    logger.error('Get matches error:', error);
    res.status(500).json({ error: 'Failed to fetch matches' });
  }
});

// Express interest or decline a match
router.post('/:matchId/decision', [
  body('decision').isIn(['INTERESTED', 'NOT_INTERESTED']).withMessage('Decision must be INTERESTED or NOT_INTERESTED'),
], authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { matchId } = req.params;
    const { decision, notes } = req.body;

    // Verify the match belongs to the current user
    const match = await prisma.match.findFirst({
      where: {
        id: matchId,
        seekerId: req.user!.id,
        status: MatchStatus.PENDING_REVIEW
      }
    });

    if (!match) {
      return res.status(404).json({ error: 'Match not found or already processed' });
    }

    // Check if user has already made a decision on this match
    const existingDecision = await prisma.matchDecision.findUnique({
      where: {
        matchId_userId: {
          matchId,
          userId: req.user!.id
        }
      }
    });

    if (existingDecision) {
      return res.status(400).json({ error: 'Decision already made for this match' });
    }

    // Count how many interests the user has expressed in this round
    if (decision === DecisionType.INTERESTED) {
      const interestCount = await prisma.matchDecision.count({
        where: {
          userId: req.user!.id,
          decision: DecisionType.INTERESTED,
          match: {
            status: MatchStatus.PENDING_REVIEW
          }
        }
      });

      if (interestCount >= 2) {
        return res.status(400).json({ error: 'Maximum of 2 interests allowed per round' });
      }
    }

    // Create the decision
    await prisma.matchDecision.create({
      data: {
        matchId,
        userId: req.user!.id,
        decision: decision as keyof typeof DecisionType,
        notes
      }
    });

    // Update match status based on decision
    let newStatus: keyof typeof MatchStatus = MatchStatus.PENDING_REVIEW;
    if (decision === DecisionType.INTERESTED) {
      newStatus = MatchStatus.INTEREST_SHOWN;
    } else if (decision === DecisionType.DECLINED) {
      newStatus = MatchStatus.DECLINED;
    }

    await prisma.match.update({
      where: { id: matchId },
      data: { status: newStatus }
    });

    logger.info(`User ${req.user!.id} made decision ${decision} on match ${matchId}`);

    res.json({
      message: 'Decision recorded successfully',
      decision,
      matchStatus: newStatus
    });

  } catch (error) {
    logger.error('Match decision error:', error);
    res.status(500).json({ error: 'Failed to record decision' });
  }
});

// Get match history
router.get('/history', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const matches = await prisma.match.findMany({
      where: {
        seekerId: req.user!.id,
        status: { not: MatchStatus.PENDING_REVIEW }
      },
      include: {
        candidate: {
          select: {
            profile: {
              select: {
                firstName: true,
                age: true,
                city: true
              }
            }
          }
        },
        decisions: {
          where: { userId: req.user!.id }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const history = matches.map((match: typeof matches[0]) => ({
      id: match.id,
      candidate: {
        firstName: match.candidate.profile?.firstName,
        age: match.candidate.profile?.age,
        city: match.candidate.profile?.city
      },
      status: match.status,
      decision: match.decisions[0]?.decision,
      createdAt: match.createdAt
    }));

    res.json({ history });

  } catch (error) {
    logger.error('Match history error:', error);
    res.status(500).json({ error: 'Failed to fetch match history' });
  }
});

// Get cooldown status
router.get('/cooldown', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const lastMatch = await prisma.match.findFirst({
      where: { seekerId: req.user!.id },
      orderBy: { createdAt: 'desc' }
    });

    if (!lastMatch) {
      return res.json({ inCooldown: false, nextMatchDate: null });
    }

    const cooldownDays = 7;
    const cooldownEnd = new Date(lastMatch.createdAt);
    cooldownEnd.setDate(cooldownEnd.getDate() + cooldownDays);

    const inCooldown = new Date() < cooldownEnd;

    res.json({
      inCooldown,
      nextMatchDate: inCooldown ? cooldownEnd : null,
      lastMatchDate: lastMatch.createdAt
    });

  } catch (error) {
    logger.error('Cooldown status error:', error);
    res.status(500).json({ error: 'Failed to get cooldown status' });
  }
});

export default router;
