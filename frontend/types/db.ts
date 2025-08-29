/**
 * Database interface types generated from Supabase schema
 * These represent the raw database row structures
 */

export interface CommunityPoolRow {
  id: number;
  name: string;
  location: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface AccessCodeRow {
  id: number;
  code: string;
  owner_user_id: string | null;
  is_used: boolean;
  used_at: string | null;
  use_count: number;
  reusable: boolean;
  revoked: boolean;
  expires_at: string | null;
  last_used_at: string | null;
  community_pool_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface UserRow {
  id: string; // UUID
  email: string;
  phone: string | null;
  community_pool_id: number | null;
  is_active: boolean;
  role: string;
  created_at: string;
  updated_at: string;
}

export interface ProfileRow {
  id: string; // UUID
  user_id: string; // UUID
  first_name: string | null;
  last_name: string | null;
  age: number | null;
  gender: 'MALE' | 'FEMALE' | null;
  city: string | null;
  bio: string | null;
  willing_to_relocate: 'YES' | 'NO' | 'MAYBE' | null;
  prayer_frequency: '5_TIMES' | '4_TIMES' | '3_TIMES' | '2_TIMES' | '1_TIME' | 'IRREGULAR' | null;
  hijab_view: 'REQUIRED' | 'PREFERRED' | 'OPTIONAL' | 'NOT_REQUIRED' | null;
  education_level: 'HIGH_SCHOOL' | 'SOME_COLLEGE' | 'BACHELORS' | 'MASTERS' | 'PHD' | 'TRADE_SCHOOL' | null;
  smoking_view: 'NEVER' | 'RARELY' | 'SOCIALLY' | 'REGULARLY' | null;
  has_children: boolean;
  wants_children: boolean;
  deen_rank: number | null; // 1-5
  family_rank: number | null; // 1-5
  career_rank: number | null; // 1-5
  financial_stability_rank: number | null; // 1-5
  lifestyle_rank: number | null; // 1-5
  is_complete: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PartnerPreferencesRow {
  id: string; // UUID
  user_id: string; // UUID
  accept_cities: any; // JSONB
  accept_relocate: any; // JSONB
  accept_prayer: any; // JSONB
  accept_education: any; // JSONB
  accept_smoking: any; // JSONB
  accept_has_children: any; // JSONB
  accept_wants_children: any; // JSONB
  age_min: number | null;
  age_max: number | null;
  importance_overrides: any; // JSONB
  deal_breakers: any; // JSONB
  created_at: string;
  updated_at: string;
}

export interface MatchRow {
  id: string; // UUID
  seeker_id: string; // UUID
  candidate_id: string; // UUID
  match_round: number;
  status: 'PENDING_REVIEW' | 'VIEWED' | 'INTERESTED' | 'PASSED' | 'MATCHED';
  compatibility_score_pct: number | null; // 0-100
  created_at: string;
  updated_at: string;
}

export interface MatchExplanationRow {
  id: string; // UUID
  match_id: string; // UUID
  explanation: string | null;
  created_at: string;
  updated_at: string;
}

export interface MatchHistoryRow {
  id: string; // UUID
  seeker_id: string; // UUID
  candidate_id: string; // UUID
  compatibility_score: number | null; // 0-100
  match_round: number;
  reasons: string | null;
  created_at: string;
}

export interface MatchRoundRow {
  seeker_id: string; // UUID (PRIMARY KEY)
  match_round: number;
  updated_at: string;
}

// Union type for all database row types
export type DatabaseRow = 
  | CommunityPoolRow
  | AccessCodeRow
  | UserRow
  | ProfileRow
  | PartnerPreferencesRow
  | MatchRow
  | MatchExplanationRow
  | MatchHistoryRow
  | MatchRoundRow;

// Table name to row type mapping
export interface DatabaseTables {
  community_pools: CommunityPoolRow;
  access_codes: AccessCodeRow;
  users: UserRow;
  profiles: ProfileRow;
  partner_preferences: PartnerPreferencesRow;
  matches: MatchRow;
  match_explanations: MatchExplanationRow;
  match_history: MatchHistoryRow;
  match_rounds: MatchRoundRow;
}

export type TableName = keyof DatabaseTables;