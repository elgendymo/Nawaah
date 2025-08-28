import { PrismaClient } from '@prisma/client';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/library';
import { logger } from '../utils/logger';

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

interface UserProfile {
  age: number;
  city: string;
  prayerFrequency: string;
  hijabView: string;
  wantsChildren: boolean;
  hasChildren?: boolean;
  smokingView: string;
  deenRank: number;
  familyRank: number;
  careerRank: number;
  financialStabilityRank: number;
  lifestyleRank: number;
  willingToRelocate?: string;
}

// Add type for Prisma query result
interface CandidateQueryResult {
  id: string;
  profile: UserProfile | null;
}

interface CandidateWithProfile {
  userId: string;
  profile: UserProfile;
}

export class MatchingEngine {
  constructor(private prisma: PrismaClient) {}

  async runWeeklyMatching(): Promise<void> {
    logger.info('Starting weekly matching cycle...');

    // Get all active community pools
    const communityPools = await this.prisma.communityPool.findMany({
      where: { isActive: true },
      include: {
        users: {
          where: {
            isActive: true,
            profile: {
              isComplete: true,
              gender: Gender.FEMALE
            }
          },
          include: { profile: true }
        }
      }
    });

    for (const pool of communityPools) {
      logger.info(`Processing matches for community pool: ${pool.name}`);

      for (const femaleSeeker of pool.users) {
        if (!femaleSeeker.profile) continue;

        // Check if user is in cooldown period
        const lastMatch = await this.prisma.match.findFirst({
          where: { seekerId: femaleSeeker.id },
          orderBy: { createdAt: 'desc' }
        });

        if (lastMatch && this.isInCooldownPeriod(lastMatch.createdAt)) {
          logger.info(`User ${femaleSeeker.id} is in cooldown period, skipping...`);
          continue;
        }

        await this.generateMatchesForSeeker(femaleSeeker.id, pool.id);
      }
    }
  }

  private isInCooldownPeriod(lastMatchDate: Date): boolean {
    const cooldownDays = 7;
    const cooldownEnd = new Date(lastMatchDate);
    cooldownEnd.setDate(cooldownEnd.getDate() + cooldownDays);
    return new Date() < cooldownEnd;
  }

  private async generateMatchesForSeeker(seekerId: string, communityPoolId: string): Promise<void> {
    // Step 1: Get candidate pool (male seekers in same community)
    const candidates = await this.prisma.user.findMany({
      where: {
        communityPoolId,
        isActive: true,
        profile: {
          isComplete: true,
          gender: Gender.MALE
        },
        NOT: {
          OR: [
            { id: seekerId },
            // Exclude previously matched/declined candidates
            {
              matchesAsCandidate: {
                some: {
                  seekerId,
                  decisions: {
                    some: {
                      userId: seekerId,
                      decision: { in: [DecisionType.DECLINED, DecisionType.INTERESTED] }
                    }
                  }
                }
              }
            }
          ]
        }
      },
      include: { profile: true }
    });

    const seeker = await this.prisma.user.findUnique({
      where: { id: seekerId },
      include: { profile: true }
    });

    if (!seeker?.profile || candidates.length === 0) {
      logger.info(`No suitable candidates found for seeker ${seekerId}`);
      return;
    }

    // Step 2: Transform candidates to match interface and apply CSP filtering
    const candidatesWithProfile: CandidateWithProfile[] = candidates
      .filter((candidate: CandidateQueryResult) => candidate.profile !== null)
      .map((candidate: CandidateQueryResult) => ({
        userId: candidate.id,
        profile: candidate.profile!
      }));
    
    const filteredCandidates = this.applyCSPFiltering(seeker.profile, candidatesWithProfile);

    if (filteredCandidates.length === 0) {
      logger.info(`No candidates passed CSP filtering for seeker ${seekerId}`);
      return;
    }

    // Step 3: Apply MCDM scoring
    const scoredCandidates = this.calculateCompatibilityScores(seeker.profile, filteredCandidates);

    // Step 4: Select top 3-4 matches
    const topMatches = scoredCandidates.slice(0, 4);

    // Step 5: Create match records with explanations
    const MAX_SCORE = 20; // 5 features * max diff 4

    for (const match of topMatches) {
      const scorePct = Math.round(((MAX_SCORE - match.score) / MAX_SCORE) * 100);

      try {
        const createdMatch = await this.prisma.match.create({
          data: {
            seekerId,
            candidateId: match.candidate.userId,
            communityPoolId,
            compatibilityScore: match.score,
            compatibilityScorePct: scorePct,
            status: MatchStatus.PENDING_REVIEW
          }
        });

        await this.prisma.matchExplanations.create({
          data: {
            matchId: createdMatch.id,
            reasons: JSON.stringify(
              this.buildMatchExplanation(seeker.profile!, match.candidate.profile)
            )
          }
        });
      } catch (error: unknown) {
        if (error instanceof PrismaClientKnownRequestError && error.code === 'P2002') {
          logger.info('Duplicate match detected, skipping');
        } else {
          logger.error('Failed to create match', error);
        }
      }
    }

    logger.info(`Created ${topMatches.length} matches for seeker ${seekerId}`);
  }

  private applyCSPFiltering(seekerProfile: UserProfile, candidates: CandidateWithProfile[]): CandidateWithProfile[] {
    return candidates.filter(candidate => {
      const candidateProfile = candidate.profile;

      // Rule 1: Relocation compatibility
      if (seekerProfile.willingToRelocate === 'NO' &&
          candidateProfile.city !== seekerProfile.city) {
        return false;
      }

      // Rule 2: Prayer frequency compatibility
      if (seekerProfile.prayerFrequency === 'FIVE_TIMES_DAILY' &&
          candidateProfile.prayerFrequency === 'RARELY') {
        return false;
      }

      // Rule 3: Hijab view compatibility
      if (seekerProfile.hijabView === 'OBLIGATORY' &&
          candidateProfile.hijabView === 'UNIMPORTANT') {
        return false;
      }

      // Rule 4: Children compatibility
      if (!seekerProfile.wantsChildren && candidateProfile.hasChildren) {
        return false;
      }

      // Rule 5: Smoking compatibility
      if (seekerProfile.smokingView === 'NEVER' &&
          candidateProfile.smokingView === 'REGULARLY') {
        return false;
      }

      // Rule 6: Age compatibility (flexible range)
      const ageDiff = Math.abs(seekerProfile.age - candidateProfile.age);
      return ageDiff <= 10;


    });
  }

  private calculateCompatibilityScores(
    seekerProfile: UserProfile,
    candidates: CandidateWithProfile[]
  ): Array<{ candidate: CandidateWithProfile; score: number }> {
    const scoredCandidates = candidates.map(candidate => {
      const candidateProfile = candidate.profile;

      // Calculate value ranking compatibility using sum of absolute differences
      const deenDiff = Math.abs(seekerProfile.deenRank - candidateProfile.deenRank);
      const familyDiff = Math.abs(seekerProfile.familyRank - candidateProfile.familyRank);
      const careerDiff = Math.abs(seekerProfile.careerRank - candidateProfile.careerRank);
      const financialDiff = Math.abs(seekerProfile.financialStabilityRank - candidateProfile.financialStabilityRank);
      const lifestyleDiff = Math.abs(seekerProfile.lifestyleRank - candidateProfile.lifestyleRank);

      const totalScore = deenDiff + familyDiff + careerDiff + financialDiff + lifestyleDiff;

      return {
        candidate,
        score: totalScore
      };
    });

    // Sort by score (lower is better)
    return scoredCandidates.sort((a, b) => a.score - b.score);
  }

  private buildMatchExplanation(seeker: UserProfile, candidate: UserProfile) {
    const diffs = [
      { feature: 'deenRank', diff: Math.abs(seeker.deenRank - candidate.deenRank) },
      { feature: 'familyRank', diff: Math.abs(seeker.familyRank - candidate.familyRank) },
      { feature: 'careerRank', diff: Math.abs(seeker.careerRank - candidate.careerRank) },
      { feature: 'financialStabilityRank', diff: Math.abs(seeker.financialStabilityRank - candidate.financialStabilityRank) },
      { feature: 'lifestyleRank', diff: Math.abs(seeker.lifestyleRank - candidate.lifestyleRank) }
    ];

    return diffs.map(d => ({
      feature: d.feature,
      note: `Difference of ${d.diff}`
    }));
  }
}
