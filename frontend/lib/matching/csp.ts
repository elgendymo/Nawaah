import { CSPFilters, UserProfile, PartnerPreferences } from './types';

/**
 * Generate SQL query for CSP-based candidate filtering
 * This enforces hard constraints before similarity scoring
 */
export function buildCSPQuery(filters: CSPFilters): string {
  const { seekerId, matchRound } = filters;

  // Note: This query is currently not used due to relationship issues in Supabase
  // The actual filtering is done in the getMatchingCandidates database method
  // This is kept for reference and future SQLite compatibility

  return `
    SELECT 
      c_u.id AS candidateUserId,
      c_p.age,
      c_p.city,
      c_p.gender,
      c_p.prayer_frequency AS prayerFrequency,
      c_p.education_level AS educationLevel,
      c_p.smoking_view AS smokingView,
      c_p.has_children AS hasChildren,
      c_p.wants_children AS wantsChildren,
      c_p.willing_to_relocate AS willingToRelocate,
      c_p.deen_rank AS deenRank,
      c_p.family_rank AS familyRank,
      c_p.career_rank AS careerRank,
      c_p.financial_stability_rank AS financialStabilityRank,
      c_p.lifestyle_rank AS lifestyleRank,
      c_p.is_complete AS isComplete
    FROM users s_u
    JOIN profiles s_p ON s_p.user_id = s_u.id
    JOIN users c_u ON c_u.community_pool_id = s_u.community_pool_id
    JOIN profiles c_p ON c_p.user_id = c_u.id
    LEFT JOIN partner_preferences s_pref ON s_pref.user_id = s_u.id
    LEFT JOIN partner_preferences c_pref ON c_pref.user_id = c_u.id
    WHERE s_u.id = $1
      AND s_u.is_active = true 
      AND s_p.is_complete = true 
      AND c_u.is_active = true 
      AND c_p.is_complete = true 
      -- Dynamic gender matching: if seeker is MALE, find FEMALE candidates and vice versa
      AND ((s_p.gender = 'MALE' AND c_p.gender = 'FEMALE') OR (s_p.gender = 'FEMALE' AND c_p.gender = 'MALE'))
      AND c_u.id != s_u.id
      
      -- No recent duplicate in same round
      AND NOT EXISTS (
        SELECT 1 FROM matches m
        WHERE m.seeker_id = s_u.id 
          AND m.candidate_id = c_u.id
          AND m.match_round = $2
      )
      
      -- Age constraints from seeker preferences
      AND (s_pref.age_min IS NULL OR c_p.age >= s_pref.age_min)
      AND (s_pref.age_max IS NULL OR c_p.age <= s_pref.age_max)
      
      -- City acceptance (JSON array contains check)
      AND (
        s_pref.accept_cities IS NULL
        OR c_p.city IN (
          SELECT json_each.value 
          FROM json_each(s_pref.accept_cities)
        )
      )
      
      -- Prayer frequency acceptance
      AND (
        s_pref.accept_prayer IS NULL
        OR c_p.prayer_frequency IN (
          SELECT json_each.value 
          FROM json_each(s_pref.accept_prayer)
        )
      )
      
      -- Education acceptance
      AND (
        s_pref.accept_education IS NULL
        OR c_p.education_level IN (
          SELECT json_each.value 
          FROM json_each(s_pref.accept_education)
        )
      )
      
      -- Smoking view acceptance
      AND (
        s_pref.accept_smoking IS NULL
        OR c_p.smoking_view IN (
          SELECT json_each.value 
          FROM json_each(s_pref.accept_smoking)
        )
      )
      
      -- Children preferences acceptance
      AND (
        s_pref.accept_has_children IS NULL
        OR CASE c_p.has_children 
           WHEN 1 THEN 'true' 
           WHEN 0 THEN 'false' 
           END IN (
          SELECT json_each.value 
          FROM json_each(s_pref.accept_has_children)
        )
      )
      
      AND (
        s_pref.accept_wants_children IS NULL
        OR CASE c_p.wants_children 
           WHEN 1 THEN 'true' 
           WHEN 0 THEN 'false' 
           END IN (
          SELECT json_each.value 
          FROM json_each(s_pref.accept_wants_children)
        )
      )
    
    -- Limit candidates for performance (can be adjusted)
    LIMIT 300
  `;
}

/**
 * Parse JSON fields in partner preferences
 */
export function parsePartnerPreferences(raw: any): PartnerPreferences | null {
  if (!raw) return null;

  try {
    return {
      acceptCities: raw.acceptCities
        ? typeof raw.acceptCities === 'string'
          ? JSON.parse(raw.acceptCities)
          : raw.acceptCities
        : undefined,
      acceptRelocate: raw.acceptRelocate
        ? typeof raw.acceptRelocate === 'string'
          ? JSON.parse(raw.acceptRelocate)
          : raw.acceptRelocate
        : undefined,
      acceptPrayer: raw.acceptPrayer
        ? typeof raw.acceptPrayer === 'string'
          ? JSON.parse(raw.acceptPrayer)
          : raw.acceptPrayer
        : undefined,
      acceptEducation: raw.acceptEducation
        ? typeof raw.acceptEducation === 'string'
          ? JSON.parse(raw.acceptEducation)
          : raw.acceptEducation
        : undefined,
      acceptSmoking: raw.acceptSmoking
        ? typeof raw.acceptSmoking === 'string'
          ? JSON.parse(raw.acceptSmoking)
          : raw.acceptSmoking
        : undefined,
      acceptHasChildren: raw.acceptHasChildren
        ? typeof raw.acceptHasChildren === 'string'
          ? JSON.parse(raw.acceptHasChildren)
          : raw.acceptHasChildren
        : undefined,
      acceptWantsChildren: raw.acceptWantsChildren
        ? typeof raw.acceptWantsChildren === 'string'
          ? JSON.parse(raw.acceptWantsChildren)
          : raw.acceptWantsChildren
        : undefined,
      ageMin: raw.ageMin,
      ageMax: raw.ageMax,
      importanceOverrides: raw.importanceOverrides
        ? typeof raw.importanceOverrides === 'string'
          ? JSON.parse(raw.importanceOverrides)
          : raw.importanceOverrides
        : undefined,
      dealBreakers: raw.dealBreakers
        ? typeof raw.dealBreakers === 'string'
          ? JSON.parse(raw.dealBreakers)
          : raw.dealBreakers
        : undefined,
    };
  } catch (error) {
    console.error('Error parsing partner preferences:', error);
    return null;
  }
}

/**
 * Check if candidate passes deal-breaker constraints
 * Made more lenient to allow matches when preferences are not set
 */
export function passesConstraints(
  candidate: UserProfile,
  seekerPrefs: PartnerPreferences | null
): boolean {
  // If no preferences are set, allow all candidates
  if (!seekerPrefs?.dealBreakers) {
    console.log(`✅ No deal-breakers set for candidate ${candidate.id}, allowing match`);
    return true;
  }

  const dealBreakers = seekerPrefs.dealBreakers;

  // Only check deal-breakers if they are explicitly set and preferences exist
  if (dealBreakers.prayerFrequency && seekerPrefs.acceptPrayer && seekerPrefs.acceptPrayer.length > 0) {
    if (!seekerPrefs.acceptPrayer.includes(candidate.prayerFrequency)) {
      console.log(`❌ Prayer frequency deal-breaker: ${candidate.prayerFrequency} not in ${seekerPrefs.acceptPrayer}`);
      return false;
    }
  }

  if (dealBreakers.children && seekerPrefs.acceptWantsChildren && seekerPrefs.acceptWantsChildren.length > 0) {
    if (!seekerPrefs.acceptWantsChildren.includes(candidate.wantsChildren)) {
      console.log(`❌ Wants children deal-breaker: ${candidate.wantsChildren} not in ${seekerPrefs.acceptWantsChildren}`);
      return false;
    }
  }

  // Check hasChildren deal-breaker
  if (dealBreakers.children && seekerPrefs.acceptHasChildren && seekerPrefs.acceptHasChildren.length > 0) {
    if (!seekerPrefs.acceptHasChildren.includes(candidate.hasChildren)) {
      console.log(`❌ Has children deal-breaker: ${candidate.hasChildren} not in ${seekerPrefs.acceptHasChildren}`);
      return false;
    }
  }

  if (dealBreakers.smokingView && seekerPrefs.acceptSmoking && seekerPrefs.acceptSmoking.length > 0) {
    if (!seekerPrefs.acceptSmoking.includes(candidate.smokingView)) {
      console.log(`❌ Smoking view deal-breaker: ${candidate.smokingView} not in ${seekerPrefs.acceptSmoking}`);
      return false;
    }
  }

  if (dealBreakers.educationLevel && seekerPrefs.acceptEducation && seekerPrefs.acceptEducation.length > 0) {
    if (!seekerPrefs.acceptEducation.includes(candidate.educationLevel)) {
      console.log(`❌ Education deal-breaker: ${candidate.educationLevel} not in ${seekerPrefs.acceptEducation}`);
      return false;
    }
  }

  if (dealBreakers.city && seekerPrefs.acceptCities && seekerPrefs.acceptCities.length > 0) {
    if (!seekerPrefs.acceptCities.includes(candidate.city)) {
      console.log(`❌ City deal-breaker: ${candidate.city} not in ${seekerPrefs.acceptCities}`);
      return false;
    }
  }

  console.log(`✅ Candidate ${candidate.id} passes all constraint checks`);
  return true;
}
