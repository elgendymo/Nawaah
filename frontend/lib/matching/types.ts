// Types for the hybrid matching system
export type Feature = 'prayerFrequency' | 'educationLevel' | 'smokingView' | 'city' | 'age' | 'children';

export type ImportanceLevel = 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface UserProfile {
  id: string;
  age: number;
  city: string;
  gender: string;
  prayerFrequency: string;
  educationLevel: string;
  smokingView: string;
  hasChildren: boolean;
  wantsChildren: boolean;
  willingToRelocate: string;
  deenRank: number;
  familyRank: number;
  careerRank: number;
  financialStabilityRank: number;
  lifestyleRank: number;
  isComplete: boolean;
}

export interface PartnerPreferences {
  acceptCities?: string[];
  acceptRelocate?: string[];
  acceptPrayer?: string[];
  acceptEducation?: string[];
  acceptSmoking?: string[];
  acceptHasChildren?: boolean[];
  acceptWantsChildren?: boolean[];
  ageMin?: number;
  ageMax?: number;
  importanceOverrides?: Partial<Record<Feature, ImportanceLevel>>;
  dealBreakers?: Partial<Record<Feature, boolean>>;
}

export interface MatchCandidate {
  user: UserProfile;
  pct: number;
  label: 'BEST' | 'POTENTIAL';
  reasons?: MatchReason[];
}

export interface MatchReason {
  feature: Feature;
  contribution: number;
  note: string;
}

export interface MatchPenalty {
  feature: Feature;
  penalty: number;
  note: string;
}

export interface MatchResult {
  pct: number;
  reasons: MatchReason[];
  penalties?: MatchPenalty[];
}

export interface CSPFilters {
  seekerId: string;
  matchRound: number;
  communityPoolId: string;
}
