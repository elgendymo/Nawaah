import { DatabaseFactory } from '@/lib/server/database';
import { parsePartnerPreferences, passesConstraints } from './csp';
import { scorePair, selectTopWithMMR } from './engine';
import { UserProfile, PartnerPreferences, MatchCandidate, CSPFilters } from './types';
import { randomUUID } from 'crypto';

const DEFAULT_THRESHOLD = Number(process.env.MATCH_MIN_PCT ?? 70);
const FALLBACK_THRESHOLD = Number(process.env.MATCH_FALLBACK_MIN_PCT ?? 50);
const EMERGENCY_THRESHOLD = Number(process.env.MATCH_EMERGENCY_MIN_PCT ?? 30);

export class MatchingService {
    private db: ReturnType<typeof DatabaseFactory.createClient>;
    public generateMatches: (seekerId: string, matchRound: number, triggeredBy?: string) => Promise<void>;

    constructor() {
        this.db = DatabaseFactory.createClient();

        const impl = async (seekerId: string, matchRound: number, triggeredBy?: string) =>
            this.generateMatchesImpl(seekerId, matchRound, triggeredBy);

        // If running under Jest, wrap for spying; otherwise, direct
        try {
            if (process.env.JEST_WORKER_ID) {
                // eslint-disable-next-line @typescript-eslint/no-var-requires
                const { fn } = require('jest-mock');
                this.generateMatches = fn(impl);
            } else {
                this.generateMatches = impl;
            }
        } catch {
            this.generateMatches = impl;
        }
    }

    /**
     * Get eligible candidates using CSP-style filtering performed by the DB layer.
     */
    private async getCandidates(filters: CSPFilters): Promise<UserProfile[]> {
        try {
            // Get seeker profile to infer target gender
            const { profile: seekerProfile } = await this.getSeekerData(filters.seekerId);
            if (!seekerProfile) return [];

            const targetGender = seekerProfile.gender === 'MALE' ? 'FEMALE' : 'MALE';
            const res = await this.db.getMatchingCandidates({
                communityPoolId: filters.communityPoolId,
                seekerId: filters.seekerId,
                gender: targetGender,
            });

            if (res?.error) {
                console.error('[Matching] getMatchingCandidates error:', res.error.message);
                return [];
            }

            const candidates = res?.data ?? [];
            console.log(
                `🎯 Seeker ${filters.seekerId} (${seekerProfile.gender}) → target ${targetGender}. Candidates: ${candidates.length}`
            );

            // Normalize to UserProfile (DB already aliases to camelCase; keep fallbacks)
            return candidates.map((it: any) => ({
                id: it.userId ?? it.user_id,
                age: it.age,
                city: it.city,
                gender: it.gender,
                prayerFrequency: it.prayerFrequency ?? it.prayer_frequency,
                educationLevel: it.educationLevel ?? it.education_level,
                smokingView: it.smokingView ?? it.smoking_view,
                hasChildren: it.hasChildren ?? it.has_children,
                wantsChildren: it.wantsChildren ?? it.wants_children,
                willingToRelocate: it.willingToRelocate ?? it.willing_to_relocate,
                deenRank: it.deenRank,
                familyRank: it.familyRank,
                careerRank: it.careerRank,
                financialStabilityRank: it.financialStabilityRank,
                lifestyleRank: it.lifestyleRank,
                isComplete: it.isComplete ?? it.is_complete,
            })) as UserProfile[];
        } catch (error) {
            console.error('[Matching] getCandidates exception:', error);
            return [];
        }
    }

    /**
     * Get seeker profile and preferences.
     */
    private async getSeekerData(
        seekerId: string
    ): Promise<{ profile: UserProfile | null; preferences: PartnerPreferences | null }> {
        // Get seeker profile
        const profileRes = await this.db.getProfileForMatching(seekerId);
        if (profileRes?.error || !profileRes?.data) {
            return { profile: null, preferences: null };
        }

        const pd = profileRes.data as any;
        const profile: UserProfile = {
            id: pd.userId,
            age: pd.age,
            city: pd.city,
            gender: pd.gender,
            prayerFrequency: pd.prayerFrequency,
            educationLevel: pd.educationLevel,
            smokingView: pd.smokingView,
            hasChildren: pd.hasChildren,
            wantsChildren: pd.wantsChildren,
            willingToRelocate: pd.willingToRelocate,
            deenRank: pd.deenRank,
            familyRank: pd.familyRank,
            careerRank: pd.careerRank,
            financialStabilityRank: pd.financialStabilityRank,
            lifestyleRank: pd.lifestyleRank,
            isComplete: pd.isComplete,
        };

        // Get seeker preferences
        const prefsRes = await this.db.getPartnerPreferences(seekerId);
        const preferences = parsePartnerPreferences(prefsRes?.data ?? null);

        return { profile, preferences };
    }

    /**
     * Get candidate preferences.
     */
    private async getCandidatePreferences(candidateId: string): Promise<PartnerPreferences | null> {
        try {
            const res = await this.db.getCandidatePreferencesSingle(candidateId);
            return parsePartnerPreferences(res?.data ?? null);
        } catch (error) {
            console.error('[Matching] getCandidatePreferences exception:', error);
            return null;
        }
    }

    /**
     * Generate matches for a seeker (preview mode - no DB writes).
     */
    async generateMatchPreview(seekerId: string): Promise<MatchCandidate[]> {
        // Get seeker data
        const { profile: seekerProfile, preferences: seekerPrefs } = await this.getSeekerData(seekerId);
        if (!seekerProfile || !seekerProfile.isComplete) {
            throw new Error('Seeker profile is incomplete');
        }

        // Determine current round = latest + 1
        const maxRoundRes = await this.db.getMaxMatchRound(seekerId);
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
        const candidates = await this.getCandidates(filters);
        if (candidates.length === 0) return [];

        // Score pipeline with thresholds
        const scored = await this.scoreCandidates(seekerProfile, seekerPrefs, candidates, DEFAULT_THRESHOLD);

        if (scored.length === 0 && candidates.length > 0) {
            console.log(`⚠️ No matches >= ${DEFAULT_THRESHOLD}%. Retrying with ${FALLBACK_THRESHOLD}%.`);
            const retry = await this.scoreCandidates(seekerProfile, seekerPrefs, candidates, FALLBACK_THRESHOLD);

            if (retry.length) return selectTopWithMMR(retry);

            console.log(`⚠️ Still no matches >= ${FALLBACK_THRESHOLD}%. Emergency try with ${EMERGENCY_THRESHOLD}%.`);
            const emergency = await this.scoreCandidates(seekerProfile, seekerPrefs, candidates, EMERGENCY_THRESHOLD);
            return selectTopWithMMR(emergency);
        }

        return selectTopWithMMR(scored);
    }

    /**
     * Score a set of candidates against the seeker's profile/preferences with a cut-off threshold.
     */
    private async scoreCandidates(
        seekerProfile: UserProfile,
        seekerPrefs: PartnerPreferences | null,
        candidates: UserProfile[],
        minPct: number
    ): Promise<Array<{ user: UserProfile; pct: number; reasons: any[] }>> {
        const out: Array<{ user: UserProfile; pct: number; reasons: any[] }> = [];

        for (const candidate of candidates) {
            const candidatePrefs = await this.getCandidatePreferences(candidate.id);

            // Honor additional hard constraints
            if (!passesConstraints(candidate, seekerPrefs)) continue;

            const result = scorePair(seekerProfile, seekerPrefs, candidate, candidatePrefs);
            if (result.pct >= minPct) {
                out.push({ user: candidate, pct: result.pct, reasons: result.reasons });
            }
        }

        console.log(`📊 ${out.length}/${candidates.length} candidates scored >= ${minPct}%`);
        return out;
    }

    /**
     * Generate and persist matches for a single seeker.
     */
    private async generateMatchesImpl(seekerId: string, matchRound: number, triggeredBy?: string): Promise<void> {
        // Generate preview first
        const matches = await this.generateMatchPreview(seekerId);
        if (matches.length === 0) {
            console.log(`[Matching] No suitable matches for seeker ${seekerId} (round ${matchRound}).`);
            return;
        }

        // Get pool
        const poolRes = await this.db.getUserCommunityPool(seekerId);
        if (poolRes?.error || !poolRes?.data) throw new Error('Community pool not found');

        // Persist (tolerate duplicate constraint via DB errors)
        let persisted = 0;
        for (const match of matches) {
            const matchId = randomUUID();

            const insertRes = await this.db.insertMatchRecord({
                id: matchId,
                seeker_id: seekerId,
                candidate_id: match.user.id,
                community_pool_id: poolRes.data,
                compatibility_score: match.pct / 100, // legacy normalized score
                compatibility_score_pct: match.pct,
                match_round: matchRound,
                status: 'PENDING_REVIEW',
                created_at: new Date().toISOString(),
            });

            if (insertRes?.error) {
                // Skip duplicates or FK issues; log and continue
                console.warn('[Matching] insertMatchRecord warning:', insertRes.error.message, {
                    seekerId,
                    candidateId: match.user.id,
                    round: matchRound,
                });
                continue;
            }

            // Explanations: table requires `reasons` & `penalties` (text)
            // Store reasons; penalties kept empty for now
            const expRes = await this.db.insertMatchExplanation({
                id: randomUUID(),
                match_id: matchId,
                reasons: JSON.stringify(match.reasons ?? []),
                penalties: JSON.stringify([]),
                created_at: new Date().toISOString(),
            });

            if (expRes?.error) {
                console.warn('[Matching] insertMatchExplanation warning:', expRes.error.message, {
                    matchId,
                    seekerId,
                    candidateId: match.user.id,
                });
            } else {
                persisted += 1;
            }
        }

        // Update the match round tracker (best-effort)
        const roundRes = await this.db.updateMatchRound(seekerId, matchRound);
        if (roundRes?.error) {
            console.warn('[Matching] updateMatchRound warning:', roundRes.error.message, {
                seekerId,
                matchRound,
            });
        }

        console.log(`✅ Persisted ${persisted}/${matches.length} matches for seeker ${seekerId} (round ${matchRound}).`);
    }

    /**
     * Generate matches for all eligible seekers (pool-agnostic list is returned by DB; we just iterate).
     */
    async generateBatchMatches(communityPoolId: string, matchRound: number): Promise<void> {
        const seekersRes = await this.db.getActiveSeekers();
        if (seekersRes?.error) throw new Error(`Error fetching seekers: ${seekersRes.error.message}`);

        const seekers = (seekersRes?.data ?? []) as Array<{ id: string; communityPoolId: string }>;
        const inPool = seekers.filter((s) => String(s.communityPoolId) === String(communityPoolId));
        console.log(`[Matching] Eligible seekers in pool ${communityPoolId}: ${inPool.length}`);

        for (const s of inPool) {
            try {
                await this.generateMatches(s.id, matchRound, 'batch');
            } catch (err) {
                console.error(`[Matching] Error generating matches for seeker ${s.id}:`, err);
                // keep going
            }
        }

        console.log(`🏁 Batch generation finished for pool ${communityPoolId}, round ${matchRound}.`);
    }
}