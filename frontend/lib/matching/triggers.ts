import { MatchingService } from './service';
import { DatabaseFactory } from '@/lib/server/database';
import { secureLog } from '@/lib/server/sanitizeLog';
import { scoreComparator } from './score-comparator';

export class MatchingTriggerService {
  private matchingService: MatchingService;
  private db: ReturnType<typeof DatabaseFactory.createClient>;

  constructor() {
    this.matchingService = new MatchingService();
    this.db = DatabaseFactory.createClient();
  }

  /**
   * Trigger matching when a new user completes their profile
   * This should be called after Phase 2 profile completion
   */
  async onProfileCompleted(userId: string, gender: 'MALE' | 'FEMALE'): Promise<void> {
    try {
      secureLog.info('matching_trigger.profile_completed', {
        userId,
        gender,
        triggeredAt: new Date().toISOString()
      });

      // Get user's community pool
      const poolRes = await this.db.getUserCommunityPool(userId);
      const { data: communityPoolId, error: poolError } = poolRes || { data: null, error: null };

      if (poolError || !communityPoolId) {
        secureLog.warn('matching_trigger.no_community_pool', { userId });
        return;
      }

      if (gender === 'FEMALE') {
        // Generate matches for the new female seeker
        await this.generateMatchesForNewSeeker(userId, communityPoolId);
      } else if (gender === 'MALE') {
        // Re-generate matches for existing female seekers who might now match with this new male candidate
        await this.regenerateMatchesForExistingSeekers(userId, communityPoolId);
      }
    } catch (error: unknown) {
      secureLog.error('matching_trigger.profile_completion_error', {
        userId,
        error: String(error)
      });
    }
  }

  /**
   * Generate matches for a new female seeker
   */
  private async generateMatchesForNewSeeker(seekerId: string, communityPoolId: string): Promise<void> {
    try {
      // Get current match round for this seeker
      const maxRoundRes = await this.db.getMaxMatchRound(seekerId);
      const { data: maxRound } = maxRoundRes || { data: 0 };
      const nextRound = (maxRound || 0) + 1;

      // Generate matches
      await this.matchingService.generateMatches(seekerId, nextRound, 'profile_completion');

      secureLog.info('matching_trigger.seeker_matches_generated', {
        seekerId,
        communityPoolId,
        matchRound: nextRound
      });
    } catch (error: unknown) {
      secureLog.error('matching_trigger.seeker_generation_error', {
        seekerId,
        error: String(error)
      });
    }
  }

  /**
   * Re-generate matches for existing female seekers when a new male candidate joins
   * This ensures they get a chance to see the new candidate if they're highly compatible
   */
  private async regenerateMatchesForExistingSeekers(newCandidateId: string, communityPoolId: string): Promise<void> {
    try {
      // Get all active female seekers in the same community pool
      const seekersRes = await this.db.getActiveSeekers();
      const { data: seekers, error: seekersError } = seekersRes || { data: null, error: null };

      if (seekersError || !seekers || seekers.length === 0) {
        secureLog.info('matching_trigger.no_seekers_to_regenerate', {
          newCandidateId,
          communityPoolId
        });
        return;
      }

      // Filter seekers in the same community pool
      const poolSeekers = seekers.filter((s: any) => String(s.communityPoolId) === String(communityPoolId));

      if (poolSeekers.length === 0) {
        return;
      }

      // For each seeker, check if the new candidate would be a high-quality match
      for (const seeker of poolSeekers) {
        try {
          // Generate a preview to see if the new candidate would score highly
          const previewMatches = await this.matchingService.generateMatchPreview(seeker.id);
          
          // Check if the new candidate appears in the top matches
          const newCandidateMatch = previewMatches.find(match => match.user.id === newCandidateId);
          
          if (newCandidateMatch && newCandidateMatch.pct >= 85) {
            // High compatibility! Generate new round of matches for this seeker
            const maxRoundRes = await this.db.getMaxMatchRound(seeker.id);
            const { data: maxRound } = maxRoundRes || { data: 0 };
            const nextRound = (maxRound || 0) + 1;

            await this.matchingService.generateMatches(seeker.id, nextRound, 'new_candidate');

            secureLog.info('matching_trigger.high_compatibility_regeneration', {
              seekerId: seeker.id,
              newCandidateId,
              compatibilityScore: newCandidateMatch.pct,
              matchRound: nextRound
            });
          }
        } catch (error: unknown) {
          secureLog.error('matching_trigger.regeneration_error', {
            seekerId: seeker.id,
            newCandidateId,
            error: String(error)
          });
        }
      }
    } catch (error: unknown) {
      secureLog.error('matching_trigger.batch_regeneration_error', {
        newCandidateId,
        communityPoolId,
        error: String(error)
      });
    }
  }

  /**
   * Periodic cleanup and optimization
   * Should be called daily via cron job
   */
  async performDailyOptimization(): Promise<void> {
    try {
      secureLog.info('matching_trigger.daily_optimization_started');

      // Get all community pools
      const poolsRes = await this.db.getAllCommunityPools?.();
      const pools = poolsRes?.data || [];

      for (const pool of pools) {
        try {
          // Step 1: Run score comparisons for all active seekers in this pool
          await this.runScoreComparisonsForPool(pool.id);
          
          // Step 2: Generate new match round for all seekers who haven't had matches in the last 7 days
          await this.generateMatchesForInactiveSeekers(pool.id);
        } catch (error: unknown) {
          secureLog.error('matching_trigger.pool_optimization_error', {
            poolId: pool.id,
            error: String(error)
          });
        }
      }

      secureLog.info('matching_trigger.daily_optimization_completed');
    } catch (error: unknown) {
      secureLog.error('matching_trigger.daily_optimization_error', {
        error: String(error)
      });
    }
  }

  /**
   * Run score comparisons for all active seekers in a community pool
   */
  private async runScoreComparisonsForPool(communityPoolId: string): Promise<void> {
    try {
      // Get active seekers in this community pool
      const seekersRes = await this.db.getActiveSeekers();
      const { data: seekers, error: seekersError } = seekersRes || { data: null, error: null };

      if (seekersError || !seekers || seekers.length === 0) {
        return;
      }

      // Filter seekers by community pool
      const poolSeekers = seekers.filter((s: any) => String(s.communityPoolId) === String(communityPoolId));

      if (poolSeekers.length === 0) {
        return;
      }

      // Extract seeker IDs
      const seekerIds = poolSeekers.map((s: any) => s.id);

      // Run batch score comparison
      const result = await scoreComparator.batchCompareScores(seekerIds);

      secureLog.info('matching_trigger.score_comparison_completed', {
        communityPoolId,
        ...result
      });
    } catch (error: unknown) {
      secureLog.error('matching_trigger.score_comparison_error', {
        communityPoolId,
        error: String(error)
      });
    }
  }

  /**
   * Generate matches for seekers who haven't had new matches recently
   */
  private async generateMatchesForInactiveSeekers(communityPoolId: string): Promise<void> {
    try {
      // Get seekers who haven't had matches in the last 7 days
      const inactiveSeekers = await this.db.getInactiveSeekers?.(7); // Last 7 days
      
      if (!inactiveSeekers?.data || inactiveSeekers.data.length === 0) {
        return;
      }

      // Filter by community pool
      const poolInactiveSeekers = inactiveSeekers.data.filter(
        (s: any) => String(s.communityPoolId) === String(communityPoolId)
      );

      for (const seeker of poolInactiveSeekers) {
        try {
          // Get current match round
          const maxRoundRes = await this.db.getMaxMatchRound(seeker.id);
          const { data: maxRound } = maxRoundRes || { data: 0 };
          const nextRound = (maxRound || 0) + 1;

          await this.matchingService.generateMatches(seeker.id, nextRound, 'daily_refresh');

          secureLog.info('matching_trigger.inactive_seeker_refreshed', {
            seekerId: seeker.id,
            matchRound: nextRound
          });
        } catch (error: unknown) {
          secureLog.error('matching_trigger.inactive_refresh_error', {
            seekerId: seeker.id,
            error: String(error)
          });
        }
      }
    } catch (error: unknown) {
      secureLog.error('matching_trigger.inactive_seekers_error', {
        communityPoolId,
        error: String(error)
      });
    }
  }
}

// Singleton instance
export const matchingTriggers = new MatchingTriggerService();