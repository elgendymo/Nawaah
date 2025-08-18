import { CSPFilters, UserProfile, PartnerPreferences } from './types';

/**
 * Generate SQL query for CSP-based candidate filtering
 * This enforces hard constraints before similarity scoring
 */
export function buildCSPQuery(filters: CSPFilters): string {
  const { seekerId, matchRound } = filters;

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
      AND s_p.gender = 'FEMALE'
      AND c_u.is_active = true 
      AND c_p.is_complete = true 
      AND c_p.gender = 'MALE'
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
      acceptCities: raw.accept_cities ? JSON.parse(raw.accept_cities) : undefined,
      acceptRelocate: raw.accept_relocate ? JSON.parse(raw.accept_relocate) : undefined,
      acceptPrayer: raw.accept_prayer ? JSON.parse(raw.accept_prayer) : undefined,
      acceptEducation: raw.accept_education ? JSON.parse(raw.accept_education) : undefined,
      acceptSmoking: raw.accept_smoking ? JSON.parse(raw.accept_smoking) : undefined,
      acceptHasChildren: raw.accept_has_children ? JSON.parse(raw.accept_has_children) : undefined,
      acceptWantsChildren: raw.accept_wants_children ? JSON.parse(raw.accept_wants_children) : undefined,
      ageMin: raw.age_min,
      ageMax: raw.age_max,
      importanceOverrides: raw.importance_overrides ? JSON.parse(raw.importance_overrides) : undefined,
      dealBreakers: raw.deal_breakers ? JSON.parse(raw.deal_breakers) : undefined,
    };
  } catch (error) {
    console.error('Error parsing partner preferences:', error);
    return null;
  }
}

/**
 * Check if candidate passes deal-breaker constraints
 */
export function passesConstraints(
  candidate: UserProfile,
  seekerPrefs: PartnerPreferences | null
): boolean {
  if (!seekerPrefs?.dealBreakers) return true;

  const dealBreakers = seekerPrefs.dealBreakers;

  // Check each deal-breaker
  if (dealBreakers.prayerFrequency && seekerPrefs.acceptPrayer) {
    if (!seekerPrefs.acceptPrayer.includes(candidate.prayerFrequency)) {
      return false;
    }
  }

  if (dealBreakers.children && seekerPrefs.acceptWantsChildren) {
    const wantsChildrenStr = candidate.wantsChildren.toString();
    if (!seekerPrefs.acceptWantsChildren.includes(candidate.wantsChildren)) {
      return false;
    }
  }

  // Check hasChildren deal-breaker
  if (dealBreakers.children && seekerPrefs.acceptHasChildren) {
    if (!seekerPrefs.acceptHasChildren.includes(candidate.hasChildren)) {
      return false;
    }
  }

  if (dealBreakers.smokingView && seekerPrefs.acceptSmoking) {
    if (!seekerPrefs.acceptSmoking.includes(candidate.smokingView)) {
      return false;
    }
  }

  if (dealBreakers.educationLevel && seekerPrefs.acceptEducation) {
    if (!seekerPrefs.acceptEducation.includes(candidate.educationLevel)) {
      return false;
    }
  }

  if (dealBreakers.city && seekerPrefs.acceptCities) {
    if (!seekerPrefs.acceptCities.includes(candidate.city)) {
      return false;
    }
  }

  return true;
}
