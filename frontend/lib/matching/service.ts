import {DatabaseFactory} from '@/lib/server/database';
import {parsePartnerPreferences, passesConstraints} from './csp';
import {scorePair, selectTopWithMMR} from './engine';
import {UserProfile, PartnerPreferences, MatchCandidate, CSPFilters} from './types';
import { genId } from '@/lib/uuid';
import { secureLog } from '@/lib/server/sanitizeLog';
import { logger } from '@/lib/logging';
import { serviceResultHandler, EnhancedServiceResult, isSuccessResult } from '@/lib/utils/service-result';
import {
  MatchingFilters,
  MatchRecordPayload,
  MatchExplanationPayload,
  isValidMatchingFilters
} from '@/lib/types/service-types';
import { BaseService, HealthCheckCapableService } from '@/lib/services/base-service';

const DEFAULT_THRESHOLD = Number(process.env.MATCH_MIN_PCT ?? 70);
const FALLBACK_THRESHOLD = Number(process.env.MATCH_FALLBACK_MIN_PCT ?? 50);
const EMERGENCY_THRESHOLD = Number(process.env.MATCH_EMERGENCY_MIN_PCT ?? 30);

export class MatchingService extends BaseService implements HealthCheckCapableService {
    private db: ReturnType<typeof DatabaseFactory.createClient>;
    private lastCandidateCount = 0;
    public generateMatches: (seekerId: string, matchRound: number, triggeredBy?: string) => Promise<{ attempted: number; persisted: number }>;

    constructor() {
        super('MatchingService');
        this.db = DatabaseFactory.createClient();

        const impl = async (seekerId: string, matchRound: number, triggeredBy?: string) =>
            this.generateMatchesImpl(seekerId, matchRound, triggeredBy);

        // Keep it simple to avoid eslint rule @typescript-eslint/no-var-requires
        this.generateMatches = impl;
    }

    /**
     * Get eligible candidates using CSP-style filtering performed by the DB layer.
     */
    private async getCandidates(filters: CSPFilters): Promise<EnhancedServiceResult<UserProfile[]>> {
        return serviceResultHandler.wrapOperation(async () => {
            // Get seeker profile to infer target gender
            const seekerDataResult = await this.getSeekerData(filters.seekerId);
            if (!isSuccessResult(seekerDataResult) || !seekerDataResult.data.profile) {
                throw new Error('Seeker profile not found or incomplete');
            }

            const seekerProfile = seekerDataResult.data.profile;
            const targetGender = seekerProfile.gender === 'MALE' ? 'FEMALE' : 'MALE';

            const matchingFilters: MatchingFilters = {
                communityPoolId: filters.communityPoolId,
                seekerId: filters.seekerId,
                gender: targetGender as 'MALE' | 'FEMALE',
            };

            if (!isValidMatchingFilters(matchingFilters)) {
                throw new Error('Invalid matching filters provided');
            }

            const res = await this.db.getMatchingCandidates(matchingFilters);

            if (res?.error) {
                throw new Error(`Database error: ${res.error.message}`);
            }

            const candidates = res?.data ?? [];
            logger.info('Matching candidates found', {
                seekerId: filters.seekerId,
                seekerGender: seekerProfile.gender,
                targetGender,
                candidateCount: candidates.length
            });

            // Normalize to UserProfile with type safety
            return candidates.map(this.normalizeCandidateProfile);
        }, 'getCandidates');
    }

    /**
     * Safely normalize candidate profile from database result
     */
    private normalizeCandidateProfile(candidate: Record<string, unknown>): UserProfile {
        return {
            id: String(candidate.userId ?? candidate.user_id ?? ''),
            age: Number(candidate.age) || 0,
            city: String(candidate.city ?? ''),
            gender: String(candidate.gender ?? ''),
            prayerFrequency: String(candidate.prayerFrequency ?? candidate.prayer_frequency ?? ''),
            educationLevel: String(candidate.educationLevel ?? candidate.education_level ?? ''),
            smokingView: String(candidate.smokingView ?? candidate.smoking_view ?? ''),
            hasChildren: Boolean(candidate.hasChildren ?? candidate.has_children ?? false),
            wantsChildren: Boolean(candidate.wantsChildren ?? candidate.wants_children ?? false),
            willingToRelocate: String(candidate.willingToRelocate ?? candidate.willing_to_relocate ?? ''),
            deenRank: Number(candidate.deenRank) || 0,
            familyRank: Number(candidate.familyRank) || 0,
            careerRank: Number(candidate.careerRank) || 0,
            financialStabilityRank: Number(candidate.financialStabilityRank) || 0,
            lifestyleRank: Number(candidate.lifestyleRank) || 0,
            isComplete: Boolean(candidate.isComplete ?? candidate.is_complete ?? false),
        };
    }

    /**
     * Get seeker profile and preferences with enhanced type safety.
     */
    private async getSeekerData(
        seekerId: string
    ): Promise<EnhancedServiceResult<{ profile: UserProfile | null; preferences: PartnerPreferences | null }>> {
        return serviceResultHandler.wrapOperation(async () => {
            // Get seeker profile
            const profileRes = await this.db.getProfileForMatching(seekerId);
            if (profileRes?.error) {
                throw new Error(`Failed to get profile: ${profileRes.error.message}`);
            }

            if (!profileRes?.data) {
                return { profile: null, preferences: null };
            }

            const profileData = this.normalizeProfileData(profileRes.data);

            // Get seeker preferences
            const prefsRes = await this.db.getPartnerPreferences(seekerId);
            const preferences = parsePartnerPreferences(prefsRes?.data ?? null);

            return { profile: profileData, preferences };
        }, 'getSeekerData');
    }

    /**
     * Safely normalize profile data from database
     */
    private normalizeProfileData(data: Record<string, unknown>): UserProfile {
        return {
            id: String(data.userId ?? data.id ?? ''),
            age: Number(data.age) || 0,
            city: String(data.city ?? ''),
            gender: String(data.gender ?? ''),
            prayerFrequency: String(data.prayerFrequency ?? ''),
            educationLevel: String(data.educationLevel ?? ''),
            smokingView: String(data.smokingView ?? ''),
            hasChildren: Boolean(data.hasChildren ?? false),
            wantsChildren: Boolean(data.wantsChildren ?? false),
            willingToRelocate: String(data.willingToRelocate ?? ''),
            deenRank: Number(data.deenRank) || 0,
            familyRank: Number(data.familyRank) || 0,
            careerRank: Number(data.careerRank) || 0,
            financialStabilityRank: Number(data.financialStabilityRank) || 0,
            lifestyleRank: Number(data.lifestyleRank) || 0,
            isComplete: Boolean(data.isComplete ?? false),
        };
    }

    /**
     * Get candidate preferences with enhanced error handling.
     */
    private async getCandidatePreferences(candidateId: string): Promise<EnhancedServiceResult<PartnerPreferences | null>> {
        return serviceResultHandler.wrapOperation(async () => {
            const res = await this.db.getCandidatePreferencesSingle(candidateId);
            if (res?.error) {
                throw new Error(`Failed to get candidate preferences: ${res.error.message}`);
            }
            return parsePartnerPreferences(res?.data ?? null);
        }, 'getCandidatePreferences');
    }

    /**
     * Generate matches for a seeker (preview mode - no DB writes) with enhanced type safety.
     * Returns EnhancedServiceResult for internal use, maintains compatibility layer.
     */
    private async generateMatchPreviewEnhanced(seekerId: string): Promise<EnhancedServiceResult<MatchCandidate[]>> {
        return serviceResultHandler.wrapOperation(async () => {
            // Get seeker data
            const seekerDataResult = await this.getSeekerData(seekerId);
            if (!isSuccessResult(seekerDataResult)) {
                throw new Error('Failed to get seeker data');
            }

            const { profile: seekerProfile, preferences: seekerPrefs } = seekerDataResult.data;
            if (!seekerProfile || !seekerProfile.isComplete) {
                throw new Error('Seeker profile is incomplete');
            }

            // Determine current round = latest + 1
            const maxRoundRes = await this.db.getMaxMatchRound(seekerId);
            if (maxRoundRes?.error) {
                throw new Error(`Failed to get max round: ${maxRoundRes.error.message}`);
            }
            const maxRound = maxRoundRes?.data ?? 0;
            const currentRound = (maxRound || 0) + 1;

            // User's community pool
            const poolRes = await this.db.getUserCommunityPool(seekerId);
            if (poolRes?.error || !poolRes?.data) {
                throw new Error('User community pool not found');
            }

            const filters: CSPFilters = {
                seekerId,
                matchRound: currentRound,
                communityPoolId: poolRes.data,
            };

            // Pull candidates
            const candidatesResult = await this.getCandidates(filters);
            if (!isSuccessResult(candidatesResult)) {
                throw new Error('Failed to get candidates');
            }

            const candidates = candidatesResult.data;
            this.lastCandidateCount = candidates.length;
            secureLog.info('matching.candidates_fetched', {
                seekerId,
                round: currentRound,
                poolId: poolRes.data,
                candidates: candidates.length,
            });

            if (candidates.length === 0) return [];

            // Score pipeline with thresholds
            const scoredResult = await this.scoreCandidates(seekerProfile, seekerPrefs, candidates, DEFAULT_THRESHOLD);
            if (!isSuccessResult(scoredResult)) {
                throw new Error('Failed to score candidates');
            }

            let scored = scoredResult.data;

            if (scored.length === 0 && candidates.length > 0) {
                const retryResult = await this.scoreCandidates(seekerProfile, seekerPrefs, candidates, FALLBACK_THRESHOLD);
                if (isSuccessResult(retryResult) && retryResult.data.length > 0) {
                    return selectTopWithMMR(retryResult.data);
                }

                const emergencyResult = await this.scoreCandidates(seekerProfile, seekerPrefs, candidates, EMERGENCY_THRESHOLD);
                if (isSuccessResult(emergencyResult)) {
                    return selectTopWithMMR(emergencyResult.data);
                }
            }

            return selectTopWithMMR(scored);
        }, 'generateMatchPreview');
    }

    /**
     * Score a set of candidates against the seeker's profile/preferences with a cut-off threshold.
     */
    private async scoreCandidates(
        seekerProfile: UserProfile,
        seekerPrefs: PartnerPreferences | null,
        candidates: UserProfile[],
        minPct: number
    ): Promise<EnhancedServiceResult<Array<{ user: UserProfile; pct: number; reasons: unknown[] }>>> {
        return serviceResultHandler.wrapOperation(async () => {
            const out: Array<{ user: UserProfile; pct: number; reasons: unknown[] }> = [];

            for (const candidate of candidates) {
                const candidatePrefsResult = await this.getCandidatePreferences(candidate.id);
                if (!isSuccessResult(candidatePrefsResult)) {
                    // Log warning but continue with other candidates
                    logger.warn('Failed to get candidate preferences', {
                        candidateId: candidate.id,
                        error: candidatePrefsResult.error?.message
                    });
                    continue;
                }

                const candidatePrefs = candidatePrefsResult.data;

                // Honor additional hard constraints
                if (!passesConstraints(candidate, seekerPrefs)) continue;

                const result = scorePair(seekerProfile, seekerPrefs, candidate, candidatePrefs);
                if (result.pct >= minPct) {
                    out.push({ user: candidate, pct: result.pct, reasons: result.reasons });
                }
            }
            return out;
        }, 'scoreCandidates');
    }

    /**
     * Generate and persist matches for a single seeker with enhanced type safety.
     */
    private async generateMatchesImpl(seekerId: string, matchRound: number, triggeredBy?: string): Promise<{ attempted: number; persisted: number }> {
        // Get pool for logging
        const poolRes = await this.db.getUserCommunityPool(seekerId);
        if (poolRes?.error || !poolRes?.data) {
            throw new Error('Community pool not found');
        }

        secureLog.info('matching.start', { seekerId, round: matchRound, poolId: poolRes.data, triggeredBy });

        // Generate preview first
        const matchesResult = await this.generateMatchPreviewEnhanced(seekerId);
        if (!isSuccessResult(matchesResult)) {
            throw new Error(`Failed to generate match preview: ${matchesResult.error?.message}`);
        }

        const matches = matchesResult.data;
        const candidateCount = this.lastCandidateCount;
        if (matches.length === 0) {
            secureLog.info('matching.none', { seekerId, round: matchRound, poolId: poolRes.data, candidates: candidateCount });
            return { attempted: 0, persisted: 0 };
        }

        // Persist matches with enhanced type safety
        let persisted = 0;
        for (const match of matches) {
            const matchId = genId();

            const matchRecord: MatchRecordPayload = {
                id: matchId,
                seeker_id: seekerId,
                candidate_id: match.user.id,
                community_pool_id: poolRes.data,
                compatibility_score: match.pct / 100, // legacy normalized score
                compatibility_score_pct: match.pct,
                match_round: matchRound,
                status: 'PENDING_REVIEW',
                created_at: new Date().toISOString(),
            };

            const insertRes = await this.db.insertMatchRecord(matchRecord);

            if (insertRes?.error) {
                // Skip duplicates or FK issues; log and continue
                secureLog.warn('matching.insert_match_warning', {
                    seekerId,
                    candidateId: match.user.id,
                    round: matchRound,
                    error: insertRes.error.message,
                });
                continue;
            }

            // Store explanations with type safety
            const explanationPayload: MatchExplanationPayload = {
                id: genId(),
                match_id: matchId,
                reasons: JSON.stringify(match.reasons ?? []),
                penalties: JSON.stringify([]),
                created_at: new Date().toISOString(),
            };

            const expRes = await this.db.insertMatchExplanation(explanationPayload);

            if (expRes?.error) {
                secureLog.warn('matching.insert_explanation_warning', {
                    matchId,
                    seekerId,
                    candidateId: match.user.id,
                    error: expRes.error.message,
                });
            } else {
                persisted += 1;
            }
        }

        // Update the match round tracker (best-effort)
        const roundRes = await this.db.updateMatchRound(seekerId, matchRound);
        if (roundRes?.error) {
            secureLog.warn('matching.update_round_warning', {
                seekerId,
                matchRound,
                error: roundRes.error.message,
            });
        }

        secureLog.info('matching.end', {
            seekerId,
            round: matchRound,
            poolId: poolRes.data,
            candidates: candidateCount,
            attempted: matches.length,
            persisted,
        });

        return { attempted: matches.length, persisted };
    }

    /**
     * Generate matches for all eligible seekers (pool-agnostic list is returned by DB; we just iterate).
     */
    async generateBatchMatches(communityPoolId: string, matchRound: number): Promise<{ attempted: number; persisted: number; seekers: number }> {
        const seekersRes = await this.db.getActiveSeekers();
        if (seekersRes?.error) throw new Error(`Error fetching seekers: ${seekersRes.error.message}`);

        const seekers = (seekersRes?.data ?? []) as Array<{ id: string; communityPoolId: string }>;
        const inPool = seekers.filter((s) => String(s.communityPoolId) === String(communityPoolId));

        secureLog.info('matching.batch_start', { poolId: communityPoolId, round: matchRound, seekers: inPool.length });

        let attempted = 0;
        let persisted = 0;

        for (const s of inPool) {
            try {
                const res = await this.generateMatches(s.id, matchRound, 'batch');
                attempted += res.attempted;
                persisted += res.persisted;
            } catch (err: unknown) {
                secureLog.error('matching.batch_seeker_error', {
                    seekerId: s.id,
                    error: String(err),
                });
                // keep going
            }
        }

        secureLog.info('matching.batch_end', { poolId: communityPoolId, round: matchRound, seekers: inPool.length, attempted, persisted });

        return { attempted, persisted, seekers: inPool.length };
    }

    /**
     * Public API - Generate matches for a seeker (preview mode - no DB writes)
     * Maintains backward compatibility by unwrapping the enhanced result
     */
    async generateMatchPreview(seekerId: string): Promise<MatchCandidate[]> {
        const result = await this.generateMatchPreviewEnhanced(seekerId);
        if (isSuccessResult(result)) {
            return result.data;
        }
        // Maintain backward compatibility by throwing errors
        throw new Error(result.error?.message || 'Failed to generate match preview');
    }

    /**
     * Get health information for the matching service
     */
    public async getHealthInfo() {
        try {
            // Check database connectivity
            const dbHealth = await this.db.healthCheck();

            // Check if we can get a sample user count (basic functionality test)
            const seekersResult = await this.db.getActiveSeekers();

            const isHealthy = dbHealth.status === 'ok' && !seekersResult?.error;

            return {
                status: isHealthy ? 'healthy' as const : 'degraded' as const,
                lastOperation: new Date().toISOString(),
                details: {
                    serviceName: this.serviceName,
                    database: {
                        status: dbHealth.status,
                        type: dbHealth.database
                    },
                    activeSeekers: seekersResult?.data?.length || 0,
                    lastCandidateCount: this.lastCandidateCount,
                    thresholds: {
                        default: DEFAULT_THRESHOLD,
                        fallback: FALLBACK_THRESHOLD,
                        emergency: EMERGENCY_THRESHOLD
                    }
                }
            };
        } catch (error) {
            return {
                status: 'unhealthy' as const,
                lastOperation: new Date().toISOString(),
                details: {
                    serviceName: this.serviceName,
                    error: error instanceof Error ? error.message : 'Unknown error'
                }
            };
        }
    }
}