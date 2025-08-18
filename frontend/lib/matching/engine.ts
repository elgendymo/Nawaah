import { Feature, ImportanceLevel, UserProfile, PartnerPreferences, MatchResult, MatchReason, MatchCandidate } from './types';

/**
 * Convert rank (1-5) or importance override to weight (0-1)
 */
function weight(rank?: number, override?: ImportanceLevel): number {
  const importanceMap: Record<ImportanceLevel, number> = {
    NONE: 0,
    LOW: 0.3,
    MEDIUM: 0.6,
    HIGH: 0.85,
    CRITICAL: 1.0
  };

  if (override) return importanceMap[override];
  if (rank) return Math.min(1, Math.max(0.2, rank / 5)); // 1..5 → 0.2..1
  return 0.6; // default weight
}

/**
 * Categorical similarity (exact match)
 */
function simCategorical(a?: string, b?: string): number {
  return a && b && a === b ? 1 : 0;
}

/**
 * Binary similarity
 */
function simBinary(a?: boolean, b?: boolean): number {
  return a === b ? 1 : 0;
}

/**
 * Age similarity with range tolerance
 */
function simAge(a: number, b: number, range: number = 20): number {
  return Math.max(0, 1 - Math.abs(a - b) / range);
}

/**
 * City/relocation compatibility
 */
function simCity(
  seekerCity: string,
  candCity: string,
  seekerRelocate?: string,
  candRelocate?: string
): number {
  if (seekerCity === candCity) return 1;

  const softRelocate = ['WITHIN_CITY', 'WITHIN_COUNTRY', 'YES'];
  const seekerFlexible = softRelocate.includes(seekerRelocate ?? '');
  const candFlexible = softRelocate.includes(candRelocate ?? '');

  return (seekerFlexible || candFlexible) ? 0.8 : 0;
}

/**
 * Prayer frequency ordered similarity
 */
function simPrayerFrequency(a?: string, b?: string): number {
  if (!a || !b) return 0;

  const prayerOrder: Record<string, number> = {
    'FIVE_TIMES_DAILY': 1.0,
    'REGULARLY': 0.75,
    'SOMETIMES': 0.5,
    'RARELY': 0.25
  };

  const aVal = prayerOrder[a] ?? 0.3;
  const bVal = prayerOrder[b] ?? 0.3;

  return 1 - Math.abs(aVal - bVal);
}

/**
 * Education level ordered similarity
 */
function simEducation(a?: string, b?: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;

  const educationOrder: Record<string, number> = {
    'HIGH_SCHOOL': 0.2,
    'VOCATIONAL': 0.3,
    'BACHELORS': 0.6,
    'MASTERS': 0.8,
    'PHD': 1.0,
    'OTHER': 0.25
  };

  const aVal = educationOrder[a] ?? 0.4;
  const bVal = educationOrder[b] ?? 0.4;

  // Bigger penalty for education mismatches
  const diff = Math.abs(aVal - bVal);
  return Math.max(0, 1 - diff * 1.5);
}

/**
 * Score compatibility between seeker and candidate
 */
export function scorePair(
  seeker: UserProfile,
  seekerPrefs: PartnerPreferences | null,
  candidate: UserProfile,
  candidatePrefs: PartnerPreferences | null
): MatchResult {
  const contributions: Array<{ feature: Feature; w: number; s: number }> = [];

  // Calculate two-sided weights (min of both users' importance)
  const weights = {
    prayerFrequency: Math.min(
      weight(seeker.deenRank, seekerPrefs?.importanceOverrides?.prayerFrequency),
      weight(candidate.deenRank, candidatePrefs?.importanceOverrides?.prayerFrequency)
    ),
    educationLevel: Math.min(
      weight(seeker.careerRank, seekerPrefs?.importanceOverrides?.educationLevel),
      weight(candidate.careerRank, candidatePrefs?.importanceOverrides?.educationLevel)
    ),
    smokingView: Math.min(
      weight(seeker.lifestyleRank, seekerPrefs?.importanceOverrides?.smokingView),
      weight(candidate.lifestyleRank, candidatePrefs?.importanceOverrides?.smokingView)
    ),
    city: Math.min(
      weight(seeker.familyRank, seekerPrefs?.importanceOverrides?.city),
      weight(candidate.familyRank, candidatePrefs?.importanceOverrides?.city)
    ),
    age: Math.min(
      weight(seeker.familyRank, seekerPrefs?.importanceOverrides?.age),
      weight(candidate.familyRank, candidatePrefs?.importanceOverrides?.age)
    ),
    children: Math.min(
      weight(seeker.familyRank, seekerPrefs?.importanceOverrides?.children),
      weight(candidate.familyRank, candidatePrefs?.importanceOverrides?.children)
    )
  };

  // Calculate similarities
  const similarities = {
    prayerFrequency: simPrayerFrequency(seeker.prayerFrequency, candidate.prayerFrequency),
    educationLevel: simEducation(seeker.educationLevel, candidate.educationLevel),
    smokingView: simCategorical(seeker.smokingView, candidate.smokingView),
    city: simCity(seeker.city, candidate.city, seeker.willingToRelocate, candidate.willingToRelocate),
    age: simAge(seeker.age, candidate.age),
    children: (
      simBinary(seeker.hasChildren, candidate.hasChildren) +
      simBinary(seeker.wantsChildren, candidate.wantsChildren)
    ) / 2
  };

  // Apply heavy penalties for critical mismatches
  let penaltyFactor = 1.0;

  // Heavy penalty for smoking mismatch with high importance (either party)
  const seekerSmokingWeight = weight(seeker.lifestyleRank, seekerPrefs?.importanceOverrides?.smokingView);
  const candidateSmokingWeight = weight(candidate.lifestyleRank, candidatePrefs?.importanceOverrides?.smokingView);
  if (similarities.smokingView === 0 && (seekerSmokingWeight >= 0.8 || candidateSmokingWeight >= 0.8)) {
    penaltyFactor *= 0.4; // 60% penalty for smoking mismatch when either party cares highly
  }

  // Heavy penalty for children mismatch with high importance (either party)
  const seekerChildrenWeight = weight(seeker.familyRank, seekerPrefs?.importanceOverrides?.children);
  const candidateChildrenWeight = weight(candidate.familyRank, candidatePrefs?.importanceOverrides?.children);
  if (similarities.children <= 0.5 && (seekerChildrenWeight >= 0.8 || candidateChildrenWeight >= 0.8)) {
    penaltyFactor *= 0.3; // 70% penalty for children mismatch when either party cares highly
  }

  // Additional penalty for children deal-breakers specifically
  if (seekerPrefs?.importanceOverrides?.children === 'CRITICAL' && similarities.children <= 0.5) {
    penaltyFactor *= 0.4; // Additional 60% penalty for critical children mismatches
  }

  // Heavy penalty for prayer frequency mismatch with high deen rank
  if (similarities.prayerFrequency < 0.5 && (seeker.deenRank >= 4 || candidate.deenRank >= 4)) {
    penaltyFactor *= 0.5; // 50% penalty for prayer mismatch
  }

  // Age gap penalty for large differences
  if (Math.abs(seeker.age - candidate.age) > 15 && weights.age >= 0.8) {
    penaltyFactor *= 0.6; // 40% penalty for large age gaps
  }

  // Calculate weighted score
  let numerator = 0;
  let denominator = 0;

  for (const feature of Object.keys(weights) as Feature[]) {
    const w = weights[feature];
    const s = similarities[feature];
    numerator += w * s;
    denominator += w;
    contributions.push({ feature, w, s });
  }

  const baseScore = denominator > 0 ? numerator / denominator : 0;
  const finalScore = baseScore * penaltyFactor; // Apply penalty factor
  const pct = Math.round(finalScore * 100);

  // Generate reason codes (all contributors first, then take top 3)
  const allReasons: MatchReason[] = contributions
    .map(c => {
      try {
        const note = generateReasonNote(c.feature, seeker, candidate, c.s);
        return {
          feature: c.feature,
          contribution: c.w * c.s,
          note: note
        };
      } catch (error) {
        console.warn(`Error generating reason note for ${c.feature}:`, error);
        return {
          feature: c.feature,
          contribution: c.w * c.s,
          note: `Compatible in ${c.feature}`
        };
      }
    })
    .sort((a, b) => b.contribution - a.contribution);

  const reasons: MatchReason[] = allReasons.slice(0, 3);

  return { pct, reasons };
}

/**
 * Generate human-readable reason notes
 */
function generateReasonNote(feature: Feature, seeker: UserProfile, candidate: UserProfile, similarity: number): string {
  const result = (() => {
    switch (feature) {
      case 'prayerFrequency':
        if (similarity >= 0.9 && seeker.prayerFrequency) {
          return `Both have ${seeker.prayerFrequency.replace('_', ' ').toLowerCase()} prayer frequency`;
        }
        if (similarity >= 0.7) return `Similar prayer commitment levels`;
        return `Different prayer frequencies`;

      case 'educationLevel':
        if (similarity >= 0.9 && seeker.educationLevel) {
          return `Both have ${seeker.educationLevel.replace('_', ' ').toLowerCase()} education`;
        }
        if (similarity >= 0.7) return `Compatible education levels`;
        return `Different education backgrounds`;

      case 'smokingView':
        if (similarity >= 0.9 && seeker.smokingView) {
          return `Aligned smoking views (${seeker.smokingView.toLowerCase()})`;
        }
        return `Different smoking preferences`;

      case 'city':
        if (similarity >= 0.9 && seeker.city) return `Both in ${seeker.city}`;
        if (similarity >= 0.7) return `Willing to relocate for compatibility`;
        return `Different cities, limited relocation flexibility`;

      case 'age':
        const ageDiff = Math.abs((seeker.age || 0) - (candidate.age || 0));
        if (ageDiff <= 2) return `Very close in age (${ageDiff} year difference)`;
        if (ageDiff <= 5) return `Similar age range (${ageDiff} year difference)`;
        return `${ageDiff} year age difference`;

      case 'children':
        const hasMatch = seeker.hasChildren === candidate.hasChildren;
        const wantsMatch = seeker.wantsChildren === candidate.wantsChildren;
        if (hasMatch && wantsMatch) return `Aligned on having and wanting children`;
        if (hasMatch) return `Same current children status`;
        if (wantsMatch) return `Same future children goals`;
        return `Different children preferences`;

      default:
        return `Compatible in ${feature}`;
    }
  })();
  
  // Ensure we never return undefined
  if (result === undefined || result === null) {
    console.warn(`generateReasonNote returned ${result} for feature ${feature}, similarity ${similarity}`);
    return `Compatible in ${feature}`;
  }
  
  return result;
}

/**
 * Candidate similarity for MMR (to avoid near-duplicates)
 */
function candidateSimilarity(a: UserProfile, b: UserProfile): number {
  const ageS = 1 - Math.min(1, Math.abs(a.age - b.age) / 20);
  const cityS = a.city === b.city ? 1 : 0;
  const eduS = a.educationLevel === b.educationLevel ? 1 : 0;
  const prayerS = a.prayerFrequency === b.prayerFrequency ? 1 : 0;

  return (ageS + cityS + eduS + prayerS) / 4;
}

/**
 * Select top matches using MMR for diversity
 */
export function selectTopWithMMR(
  scored: Array<{ user: UserProfile; pct: number }>,
  lambda: number = 0.8
): MatchCandidate[] {
  if (!scored.length) return [];

  // Sort by score
  const byScore = [...scored].sort((a, b) => b.pct - a.pct);
  const chosen: MatchCandidate[] = [{ ...byScore[0], label: 'BEST' }];
  const pool = byScore.slice(1);

  // MMR selection for diversity
  while (chosen.length < 4 && pool.length > 0) {
    let bestIdx = 0;
    let bestValue = -Infinity;

    for (let i = 0; i < pool.length; i++) {
      const candidate = pool[i];

      // Calculate max redundancy with already chosen
      const redundancy = Math.max(
        ...chosen.map(match => candidateSimilarity(candidate.user, match.user))
      );

      // MMR score: balance quality vs diversity
      const mmrValue = lambda * candidate.pct - (1 - lambda) * redundancy * 100;

      if (mmrValue > bestValue) {
        bestValue = mmrValue;
        bestIdx = i;
      }
    }

    const selected = pool.splice(bestIdx, 1)[0];
    chosen.push({ ...selected, label: 'POTENTIAL' });
  }

  return chosen;
}
