import { MatchingService } from './service';
import { DatabaseFactory } from '@/lib/server/database';
import { secureLog } from '@/lib/server/sanitizeLog';
import { MatchCandidate } from './types';
import { handleError } from '@/lib/utils/errors';

interface StoredMatch {
  id: string;
  candidate_id: string;
  compatibility_score_pct: number;
  match_round: number;
  created_at: string;
  status: string;
}

interface ScoreComparison {
  candidateId: string;
  oldScore: number;
  newScore: number;
  scoreDelta: number;
  isImprovement: boolean;
  isSignificantChange: boolean;
}

export class MatchScoreComparator {
  private matchingService: MatchingService;
  private db: ReturnType<typeof DatabaseFactory.createClient>;

  constructor() {
    this.matchingService = new MatchingService();
    this.db = DatabaseFactory.createClient();
  }

  /**
   * Compare new match scores with existing ones and update if significant improvements are found
   */
  async compareAndUpdateMatches(seekerId: string): Promise<{
    hasSignificantUpdates: boolean;
    comparisons: ScoreComparison[];
    updatedMatches: number;
  }> {
    try {
      // Get current stored matches for this seeker
      const storedMatches = await this.getStoredMatches(seekerId);
      
      // Generate new match preview
      const newMatches = await this.matchingService.generateMatchPreview(seekerId);

      // Compare scores
      const comparisons = this.compareScores(storedMatches, newMatches);

      // Identify significant improvements (score increase of 10+ points)
      const significantImprovements = comparisons.filter(
        c => c.isImprovement && c.scoreDelta >= 10
      );

      // Update matches if there are significant improvements
      let updatedMatches = 0;
      if (significantImprovements.length > 0) {
        updatedMatches = await this.updateImprovedMatches(seekerId, significantImprovements, newMatches);
      }

      const hasSignificantUpdates = updatedMatches > 0;

      secureLog.info('match_score_comparison.completed', {
        seekerId,
        totalComparisons: comparisons.length,
        significantImprovements: significantImprovements.length,
        updatedMatches,
        hasSignificantUpdates
      });

      return {
        hasSignificantUpdates,
        comparisons,
        updatedMatches
      };
    } catch (error: unknown) {
      secureLog.error('match_score_comparison.error', {
        seekerId,
        error: String(error)
      });
      throw error;
    }
  }

  /**
   * Get stored matches for a seeker
   */
  private async getStoredMatches(seekerId: string): Promise<StoredMatch[]> {
    try {
      // Get the most recent match round for this seeker
      const maxRoundRes = await this.db.getMaxMatchRound(seekerId);
      const { data: maxRound } = maxRoundRes || { data: 0 };

      if (!maxRound || maxRound === 0) {
        return [];
      }

      // Get matches from the most recent round that are still pending review
      const matchesRes = await this.db.getCurrentMatches?.(seekerId, maxRound);
      const { data: matches } = matchesRes || { data: [] };

      return matches || [];
    } catch (error: unknown) {
      secureLog.error('match_score_comparison.get_stored_matches_error', {
        seekerId,
        error: String(error)
      });
      return [];
    }
  }

  /**
   * Compare old and new match scores
   */
  private compareScores(storedMatches: StoredMatch[], newMatches: MatchCandidate[]): ScoreComparison[] {
    const comparisons: ScoreComparison[] = [];

    for (const newMatch of newMatches) {
      const storedMatch = storedMatches.find(sm => sm.candidate_id === newMatch.user.id);
      
      if (storedMatch) {
        const oldScore = storedMatch.compatibility_score_pct;
        const newScore = newMatch.pct;
        const scoreDelta = newScore - oldScore;
        const isImprovement = scoreDelta > 0;
        const isSignificantChange = Math.abs(scoreDelta) >= 5; // 5+ point change is significant

        comparisons.push({
          candidateId: newMatch.user.id,
          oldScore,
          newScore,
          scoreDelta,
          isImprovement,
          isSignificantChange
        });
      }
    }

    return comparisons;
  }

  /**
   * Update matches that have significantly improved scores
   */
  private async updateImprovedMatches(
    seekerId: string, 
    improvements: ScoreComparison[], 
    newMatches: MatchCandidate[]
  ): Promise<number> {
    let updatedCount = 0;

    for (const improvement of improvements) {
      try {
        const newMatch = newMatches.find(nm => nm.user.id === improvement.candidateId);
        if (!newMatch) continue;

        // Update the existing match record with the new score
        const updateRes = await this.db.updateMatchScore?.(
          seekerId,
          improvement.candidateId,
          newMatch.pct
        );

        if (updateRes && !updateRes.error) {
          updatedCount++;

          secureLog.info('match_score_comparison.score_updated', {
            seekerId,
            candidateId: improvement.candidateId,
            oldScore: improvement.oldScore,
            newScore: improvement.newScore,
            scoreDelta: improvement.scoreDelta
          });
        }
      } catch (error: unknown) {
        secureLog.error('match_score_comparison.update_error', {
          seekerId,
          candidateId: improvement.candidateId,
          error: String(error)
        });
      }
    }

    return updatedCount;
  }

  /**
   * Batch process score comparisons for multiple seekers
   */
  async batchCompareScores(seekerIds: string[]): Promise<{
    totalSeekers: number;
    seekersWithUpdates: number;
    totalUpdatedMatches: number;
  }> {
    let seekersWithUpdates = 0;
    let totalUpdatedMatches = 0;

    for (const seekerId of seekerIds) {
      try {
        const result = await this.compareAndUpdateMatches(seekerId);
        
        if (result.hasSignificantUpdates) {
          seekersWithUpdates++;
          totalUpdatedMatches += result.updatedMatches;
        }
      } catch (error: unknown) {
        secureLog.error('match_score_comparison.batch_error', {
          seekerId,
          error: String(error)
        });
      }
    }

    secureLog.info('match_score_comparison.batch_completed', {
      totalSeekers: seekerIds.length,
      seekersWithUpdates,
      totalUpdatedMatches
    });

    return {
      totalSeekers: seekerIds.length,
      seekersWithUpdates,
      totalUpdatedMatches
    };
  }

  /**
   * Smart matching: Only regenerate matches if potential for significant improvements
   */
  async smartMatchUpdate(seekerId: string): Promise<boolean> {
    try {
      // First, do a quick comparison without updating
      const result = await this.compareAndUpdateMatches(seekerId);
      
      // If there are significant improvements, regenerate the full match set
      if (result.hasSignificantUpdates || result.comparisons.some(c => c.scoreDelta >= 15)) {
        // Get current match round
        const maxRoundRes = await this.db.getMaxMatchRound(seekerId);
        const { data: maxRound } = maxRoundRes || { data: 0 };
        const nextRound = (maxRound || 0) + 1;

        // Generate new matches with improved scores
        await this.matchingService.generateMatches(seekerId, nextRound, 'score_improvement');

        secureLog.info('match_score_comparison.smart_regeneration', {
          seekerId,
          previousRound: maxRound,
          newRound: nextRound,
          triggeredBy: 'significant_score_improvement'
        });

        return true;
      }

      return false;
    } catch (error: unknown) {
      secureLog.error('match_score_comparison.smart_update_error', {
        seekerId,
        error: String(error)
      });
      return false;
    }
  }
}

// Singleton instance
export const scoreComparator = new MatchScoreComparator();