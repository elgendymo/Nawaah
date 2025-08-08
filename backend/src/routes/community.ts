import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, AuthRequest, requireRole } from '../middleware/auth';
import { logger } from '../utils/logger';

const router = express.Router();
const prisma = new PrismaClient();

// Get community pool information for current user
router.get('/my-pool', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: {
        communityPool: true
      }
    });

    if (!user?.communityPool) {
      return res.status(404).json({ error: 'Community pool not found' });
    }

    res.json({
      pool: {
        id: user.communityPool.id,
        name: user.communityPool.name,
        description: user.communityPool.description,
        location: user.communityPool.location
      }
    });

  } catch (error) {
    logger.error('Get community pool error:', error);
    res.status(500).json({ error: 'Failed to fetch community pool' });
  }
});

// Get pool statistics (for organizers)
router.get('/stats', authenticateToken, requireRole(['ORGANIZER', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { communityPool: true }
    });

    if (!user?.communityPool) {
      return res.status(404).json({ error: 'Community pool not found' });
    }

    const poolId = user.communityPool.id;

    // Get member statistics
    const memberStats = await prisma.user.groupBy({
      by: ['isActive'],
      where: { communityPoolId: poolId },
      _count: { id: true }
    });

    const profileStats = await prisma.profile.groupBy({
      by: ['gender', 'isComplete'],
      where: {
        user: { communityPoolId: poolId }
      },
      _count: { id: true }
    });

    // Get match statistics
    const matchStats = await prisma.match.groupBy({
      by: ['status'],
      where: { communityPoolId: poolId },
      _count: { id: true }
    });

    res.json({
      pool: {
        name: user.communityPool.name,
        location: user.communityPool.location
      },
      stats: {
        members: memberStats,
        profiles: profileStats,
        matches: matchStats
      }
    });

  } catch (error) {
    logger.error('Get pool stats error:', error);
    res.status(500).json({ error: 'Failed to fetch pool statistics' });
  }
});

// Get pool members (basic info only, for organizers)
router.get('/members', authenticateToken, requireRole(['ORGANIZER', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { communityPool: true }
    });

    if (!user?.communityPool) {
      return res.status(404).json({ error: 'Community pool not found' });
    }

    const members = await prisma.user.findMany({
      where: {
        communityPoolId: user.communityPool.id,
        isActive: true
      },
      include: {
        profile: {
          select: {
            firstName: true,
            lastName: true,
            age: true,
            gender: true,
            city: true,
            isComplete: true,
            completedAt: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const formattedMembers = members.map((member: typeof members[0]) => ({
      id: member.id,
      email: member.email,
      role: member.role,
      profile: member.profile ? {
        name: `${member.profile.firstName} ${member.profile.lastName}`,
        age: member.profile.age,
        gender: member.profile.gender,
        city: member.profile.city,
        isComplete: member.profile.isComplete,
        completedAt: member.profile.completedAt
      } : null,
      joinedAt: member.createdAt
    }));

    res.json({ members: formattedMembers });

  } catch (error) {
    logger.error('Get pool members error:', error);
    res.status(500).json({ error: 'Failed to fetch pool members' });
  }
});

// Get match outcomes for the pool (for organizers)
router.get('/matches', authenticateToken, requireRole(['ORGANIZER', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { communityPool: true }
    });

    if (!user?.communityPool) {
      return res.status(404).json({ error: 'Community pool not found' });
    }

    const matches = await prisma.match.findMany({
      where: {
        communityPoolId: user.communityPool.id,
        status: 'INTEREST_SHOWN'
      },
      include: {
        seeker: {
          select: {
            id: true,
            profile: {
              select: {
                firstName: true,
                age: true,
                city: true
              }
            }
          }
        },
        candidate: {
          select: {
            id: true,
            profile: {
              select: {
                firstName: true,
                age: true,
                city: true
              }
            }
          }
        },
        decisions: true
      },
      orderBy: { createdAt: 'desc' }
    });

    const formattedMatches = matches.map((match: typeof matches[0]) => ({
      id: match.id,
      seeker: {
        id: match.seeker.id,
        name: match.seeker.profile?.firstName,
        age: match.seeker.profile?.age,
        city: match.seeker.profile?.city
      },
      candidate: {
        id: match.candidate.id,
        name: match.candidate.profile?.firstName,
        age: match.candidate.profile?.age,
        city: match.candidate.profile?.city
      },
      status: match.status,
      compatibilityScore: match.compatibilityScore,
      createdAt: match.createdAt
    }));

    res.json({ matches: formattedMatches });

  } catch (error) {
    logger.error('Get pool matches error:', error);
    res.status(500).json({ error: 'Failed to fetch pool matches' });
  }
});

export default router;
