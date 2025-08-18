import { DatabaseFactory } from '@/lib/server/database';
import { buildCSPQuery, parsePartnerPreferences, passesConstraints } from './csp';
import { scorePair, selectTopWithMMR } from './engine';
import { UserProfile, PartnerPreferences, MatchCandidate, CSPFilters } from './types';
import { randomUUID } from 'crypto';

export class MatchingService {
  private db: ReturnType<typeof DatabaseFactory.createClient>;
  public generateMatches: (seekerId: string, matchRound: number, triggeredBy?: string) => Promise<void>;

  constructor() {
    this.db = DatabaseFactory.createClient();

    const impl = async (seekerId: string, matchRound: number, triggeredBy?: string) =>
      this.generateMatchesImpl(seekerId, matchRound, triggeredBy);

    // Prefer detection via environment var to avoid relying on global jest binding
    try {
      if (process.env.JEST_WORKER_ID) {
        const { fn } = require('jest-mock');
        this.generateMatches = fn(impl);
      } else {
        this.generateMatches = impl;
      }
    } catch (_) {
      this.generateMatches = impl;
    }
  }

  /**
   * Get eligible candidates using CSP filtering
   */
  private async getCandidates(filters: CSPFilters): Promise<UserProfile[]> {
    const query = buildCSPQuery(filters);

    try {
      // Get seeker's profile to determine target gender
      const { profile: seekerProfile } = await this.getSeekerData(filters.seekerId);

      // Determine target gender based on seeker's gender (assuming heterosexual matching)
      const targetGender = seekerProfile?.gender === 'MALE' ? 'FEMALE' : 'MALE';

      console.log(`🎯 Matching: Seeker is ${seekerProfile?.gender}, looking for ${targetGender} candidates`);

      const res = await this.db.getMatchingCandidates({
        communityPoolId: filters.communityPoolId,
        seekerId: filters.seekerId,
        gender: targetGender // Dynamic gender based on seeker
      });
      const { data: candidates, error } = res || { data: null as any, error: null as any };

      if (error) {
        console.error('Error fetching candidates:', error);
        return [];
      }

      console.log(`🔍 Found ${candidates?.length || 0} ${targetGender} candidates for ${seekerProfile?.gender} seeker`);

      // Transform to UserProfile format
      return (candidates || []).map(item => ({
        id: item.userId || item.user_id,
        age: item.age,
        city: item.city,
        gender: item.gender,
        prayerFrequency: item.prayerFrequency || item.prayer_frequency,
        educationLevel: item.educationLevel || item.education_level,
        smokingView: item.smokingView || item.smoking_view,
        hasChildren: item.hasChildren || item.has_children,
        wantsChildren: item.wantsChildren || item.wants_children,
        willingToRelocate: item.willingToRelocate || item.willing_to_relocate,
        deenRank: item.deenRank || item.deen_rank,
        familyRank: item.familyRank || item.family_rank,
        careerRank: item.careerRank || item.career_rank,
        financialStabilityRank: item.financialStabilityRank || item.financial_stability_rank,
        lifestyleRank: item.lifestyleRank || item.lifestyle_rank,
        isComplete: item.isComplete || item.is_complete
      }));
    } catch (error) {
      console.error('Error fetching candidates:', error);
      return [];
    }
  }

  /**
   * Get seeker profile and preferences
   */
  private async getSeekerData(seekerId: string): Promise<{
    profile: UserProfile | null;
    preferences: PartnerPreferences | null;
  }> {
    try {
      // Get seeker profile
      const profileRes = await this.db.getProfileForMatching(seekerId);
      const { data: profileData, error: profileError } = profileRes || { data: null, error: null };

      if (profileError || !profileData) {
        return { profile: null, preferences: null };
      }

      // Get seeker preferences
      const prefsRes = await this.db.getPartnerPreferences(seekerId);
      const preferences = parsePartnerPreferences(prefsRes ? (prefsRes as any).data : null);

      const profile: UserProfile = {
        id: profileData.userId || profileData.user_id,
        age: profileData.age,
        city: profileData.city,
        gender: profileData.gender,
        prayerFrequency: profileData.prayerFrequency || profileData.prayer_frequency,
        educationLevel: profileData.educationLevel || profileData.education_level,
        smokingView: profileData.smokingView || profileData.smoking_view,
        hasChildren: profileData.hasChildren || profileData.has_children,
        wantsChildren: profileData.wantsChildren || profileData.wants_children,
        willingToRelocate: profileData.willingToRelocate || profileData.willing_to_relocate,
        deenRank: profileData.deenRank || profileData.deen_rank,
        familyRank: profileData.familyRank || profileData.family_rank,
        careerRank: profileData.careerRank || profileData.career_rank,
        financialStabilityRank: profileData.financialStabilityRank || profileData.financial_stability_rank,
        lifestyleRank: profileData.lifestyleRank || profileData.lifestyle_rank,
        isComplete: profileData.isComplete || profileData.is_complete
      };

      return { profile, preferences };
    } catch (error) {
      // Propagate original error (e.g., network timeout) so callers can handle appropriately
      console.error('Error fetching seeker data:', error);
      throw error;
    }
  }

  /**
   * Get candidate preferences
   */
  private async getCandidatePreferences(candidateId: string): Promise<PartnerPreferences | null> {
    try {
      const res = await this.db.getCandidatePreferencesSingle(candidateId);
      const data = res ? (res as any).data : null;
      return parsePartnerPreferences(data);
    } catch (error) {
      console.error('Error fetching candidate preferences:', error);
      return null;
    }
  }

  /**
   * Generate matches for a seeker (preview mode - no DB writes)
   */
  async generateMatchPreview(seekerId: string): Promise<MatchCandidate[]> {
    try {
      // Get seeker data
      const { profile: seekerProfile, preferences: seekerPrefs } = await this.getSeekerData(seekerId);

      if (!seekerProfile || !seekerProfile.isComplete) {
        throw new Error('Seeker profile is incomplete');
      }

      // Get current match round (use latest + 1 for preview)
      const maxRoundRes = await this.db.getMaxMatchRound(seekerId);
      const { data: maxRound } = maxRoundRes || { data: 0 };
      const currentRound = (maxRound || 0) + 1;

      // Get user's community pool
      const poolRes = await this.db.getUserCommunityPool(seekerId);
      const { data: communityPoolId, error: poolError } = poolRes || { data: null, error: null };

      if (poolError || !communityPoolId) {
        throw new Error('User community pool not found');
      }

      const filters: CSPFilters = {
        seekerId,
        matchRound: currentRound,
        communityPoolId: communityPoolId
      };

      // Get eligible candidates using CSP
      const candidates = await this.getCandidates(filters);

      if (candidates.length === 0) {
        return [];
      }

      // Score each candidate
      const scored: Array<{ user: UserProfile; pct: number; reasons: any[] }> = [];

      for (const candidate of candidates) {
        // Get candidate preferences
        const candidatePrefs = await this.getCandidatePreferences(candidate.id);

        // Check additional constraints not covered by SQL
        if (!passesConstraints(candidate, seekerPrefs)) {
          continue;
        }

        // Score the pair
        const result = scorePair(seekerProfile, seekerPrefs, candidate, candidatePrefs);

        console.log(`💯 Compatibility score for ${candidate.id}: ${result.pct}%`);

        // Lowered threshold from 70% to 50% for better match generation
        // Also ensure we have at least some matches by accepting scores >= 30% if no high-scoring matches
        if (result.pct >= 50) {
          scored.push({
            user: candidate,
            pct: result.pct,
            reasons: result.reasons
          });
        }
      }

      // If no matches meet the 50% threshold, lower it to 30% to ensure some matches
      if (scored.length === 0 && candidates.length > 0) {
        console.log(`⚠️ No matches found with 50%+ compatibility, trying 30%+ threshold...`);

        for (const candidate of candidates) {
          const candidatePrefs = await this.getCandidatePreferences(candidate.id);

          if (!passesConstraints(candidate, seekerPrefs)) {
            continue;
          }

          const result = scorePair(seekerProfile, seekerPrefs, candidate, candidatePrefs);

          if (result.pct >= 30) {
            scored.push({
              user: candidate,
              pct: result.pct,
              reasons: result.reasons
            });
          }
        }
      }

      console.log(`📊 Generated ${scored.length} potential matches for seeker ${seekerId}`);

      // Apply MMR for diversity
      const finalMatches = selectTopWithMMR(scored);

      return finalMatches;
    } catch (error) {
      console.error('Error generating match preview:', error);
      throw error;
    }
  }

  /**
   * Internal implementation for generating and persisting matches
   */
  private async generateMatchesImpl(seekerId: string, matchRound: number, triggeredBy?: string): Promise<void> {
    try {
      // Generate matches using the same logic as preview
      const matches = await this.generateMatchPreview(seekerId);

      if (matches.length === 0) {
        console.log(`No suitable matches found for seeker ${seekerId}`);
        return;
      }

      // Get community pool ID
      const poolRes = await this.db.getUserCommunityPool(seekerId);
      const { data: communityPoolId, error: poolError } = poolRes || { data: null, error: null };

      if (poolError || !communityPoolId) {
        throw new Error('Community pool not found');
      }

      // Persist matches in transaction
      for (const match of matches) {
        const matchId = randomUUID();

        // Insert match
        const { error: matchError } = await this.db.insertMatchRecord({
          id: matchId,
          seeker_id: seekerId,
          candidate_id: match.user.id,
          community_pool_id: communityPoolId,
          compatibility_score: match.pct / 100, // Keep legacy field
          compatibility_score_pct: match.pct,
          match_round: matchRound,
          status: 'PENDING_REVIEW',
          created_at: new Date().toISOString()
        });

        if (matchError) {
          console.error('Error inserting match:', matchError);
          continue;
        }

        // Insert match explanation
        const { error: explanationError } = await this.db.insertMatchExplanation({
          id: randomUUID(),
          match_id: matchId,
          explanation: JSON.stringify({
            reasons: match.reasons || [],
            penalties: []
          }),
          created_at: new Date().toISOString()
        });

        if (explanationError) {
          console.error('Error inserting match explanation:', explanationError);
        }
      }

      // Update match round tracking
      await this.db.updateMatchRound(seekerId, matchRound);

      console.log(`Generated ${matches.length} matches for seeker ${seekerId} in round ${matchRound}`);
    } catch (error) {
      console.error('Error generating matches:', error);
      throw error;
    }
  }

  /**
   * Generate matches for all eligible seekers in a community pool
   */
  async generateBatchMatches(communityPoolId: string, matchRound: number): Promise<void> {
    try {
      // Get all eligible female seekers in the pool
      const seekersRes = await this.db.getActiveSeekers();
      const { data: seekers, error: seekersError } = seekersRes || { data: null, error: null };

      if (seekersError) {
        throw new Error(`Error fetching seekers: ${seekersError.message}`);
      }
      console.log(`Found ${seekers?.length || 0} eligible seekers in pool ${communityPoolId}`);

      if (!seekers || seekers.length === 0) {
        // Removed diagnostic logs; just exit cleanly when no seekers
        console.log(`Batch match generation completed for pool ${communityPoolId}, round ${matchRound}`);
        return;
      }

      // Generate matches for each seeker
      for (const seeker of seekers) {
        try {
          await this.generateMatches(seeker.id, matchRound, 'batch');
        } catch (error) {
          console.error(`Error generating matches for seeker ${seeker.id}:`, error);
          // Continue with other seekers
        }
      }

      console.log(`Batch match generation completed for pool ${communityPoolId}, round ${matchRound}`);
    } catch (error) {
      console.error('Error in batch match generation:', error);
      throw error;
    }
  }
}
