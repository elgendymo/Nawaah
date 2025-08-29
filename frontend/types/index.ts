// User and Authentication Types
export interface User {
  id: string;
  email: string;
  role: UserRole;
  communityPool?: string;
}

export interface AuthResponse {
  message: string;
  token: string;
  user: User;
}

export enum UserRole {
  SEEKER = 'SEEKER',
  GUARDIAN = 'GUARDIAN',
  ORGANIZER = 'ORGANIZER',
  ADMIN = 'ADMIN'
}

// Profile Types
export interface Profile {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  age: number;
  gender: Gender;
  city: string;
  bio?: string;

  // Phase 1: Core Filtering (CSP)
  willingToRelocate: RelocatePreference;
  prayerFrequency: PrayerFrequency;
  hijabView: HijabView;
  educationLevel: EducationLevel;
  smokingView: SmokingView;
  hasChildren: boolean;
  wantsChildren: boolean;

  // Phase 2: Value Rankings (MCDM)
  deenRank: number;
  familyRank: number;
  careerRank: number;
  financialStabilityRank: number;
  lifestyleRank: number;

  isComplete: boolean;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export enum Gender {
  MALE = 'MALE',
  FEMALE = 'FEMALE'
}

export enum RelocatePreference {
  YES = 'YES',
  NO = 'NO',
  WITHIN_CITY = 'WITHIN_CITY',
  WITHIN_COUNTRY = 'WITHIN_COUNTRY'
}

export enum PrayerFrequency {
  FIVE_TIMES_DAILY = 'FIVE_TIMES_DAILY',
  REGULARLY = 'REGULARLY',
  SOMETIMES = 'SOMETIMES',
  RARELY = 'RARELY'
}

export enum HijabView {
  OBLIGATORY = 'OBLIGATORY',
  RECOMMENDED = 'RECOMMENDED',
  PERSONAL_CHOICE = 'PERSONAL_CHOICE',
  UNIMPORTANT = 'UNIMPORTANT'
}

export enum EducationLevel {
  HIGH_SCHOOL = 'HIGH_SCHOOL',
  BACHELORS = 'BACHELORS',
  MASTERS = 'MASTERS',
  PHD = 'PHD',
  VOCATIONAL = 'VOCATIONAL',
  OTHER = 'OTHER'
}

export enum SmokingView {
  NEVER = 'NEVER',
  SOCIALLY = 'SOCIALLY',
  REGULARLY = 'REGULARLY',
  NO_PREFERENCE = 'NO_PREFERENCE'
}

// Match Types
export interface Match {
  id: string;
  compatibilityScore: number;
  compatibilityScorePct?: number;
  reasons?: string | MatchingReasons;
  candidate: MatchCandidate;
  createdAt: string;
}

export interface MatchingReasons {
  strengths: string[];
  challenges: string[];
  summary: string;
}

export interface SeekerMatch {
  id: string;
  candidateId: string;
  compatibilityScorePct: number;
  matchRound: number;
  status: string;
  createdAt: string;
  firstName: string;
  lastName: string;
  age: number;
  city: string;
  gender: string;
}

export interface MatchCandidate {
  id: string;
  firstName: string;
  age: number;
  city: string;
  educationLevel: EducationLevel;
  bio?: string;
  values: {
    deen: number;
    family: number;
    career: number;
    financialStability: number;
    lifestyle: number;
  };
}

export enum MatchStatus {
  PENDING_REVIEW = 'PENDING_REVIEW',
  INTEREST_SHOWN = 'INTEREST_SHOWN',
  MUTUAL_INTEREST = 'MUTUAL_INTEREST',
  DECLINED = 'DECLINED',
  EXPIRED = 'EXPIRED'
}

export enum DecisionType {
  INTERESTED = 'INTERESTED',
  DECLINED = 'DECLINED',
  MAYBE = 'MAYBE'
}

export interface MatchDecision {
  decision: DecisionType;
  notes?: string;
}

// Community Types
export interface CommunityPool {
  id: string;
  name: string;
  description?: string;
  location: string;
}

// Form Types
export interface Phase1FormData {
  firstName: string;
  lastName: string;
  age: number;
  gender: Gender;
  city: string;
  bio?: string;
  willingToRelocate: RelocatePreference;
  prayerFrequency: PrayerFrequency;
  hijabView: HijabView;
  educationLevel: EducationLevel;
  smokingView: SmokingView;
  hasChildren: boolean;
  wantsChildren: boolean;
}

export interface Phase2FormData {
  deenRank: number;
  familyRank: number;
  careerRank: number;
  financialStabilityRank: number;
  lifestyleRank: number;
}

export interface ValueRanking {
  id: string;
  label: string;
  description: string;
  rank: number;
}

// API Response Types
export interface ProfileStatus {
  hasProfile: boolean;
  isComplete: boolean;
  completedAt?: string;
  name?: string;
}

export interface CooldownStatus {
  inCooldown: boolean;
  nextMatchDate?: string;
  lastMatchDate?: string;
}

export interface VerifyAccessCodeResponse {
  valid: boolean;
  communityPool?: {
    id: string | number;
    name: string;
    location?: string;
    description?: string;
  };
  requestId?: string;
}

// Database Types - Re-export from dedicated modules
export * from './db';
export * from './schemas';

// Database table definitions for type-safe operations
export interface DatabaseTables {
  community_pools: {
    Row: import('./db').CommunityPoolRow;
    Insert: import('./schemas').CommunityPool;
    Update: Partial<import('./schemas').CommunityPool>;
  };
  access_codes: {
    Row: import('./db').AccessCodeRow;
    Insert: import('./schemas').AccessCodeInput;
    Update: Partial<import('./schemas').AccessCodeInput>;
  };
  users: {
    Row: import('./db').UserRow;
    Insert: import('./schemas').UserInput;
    Update: Partial<import('./schemas').UserInput>;
  };
  profiles: {
    Row: import('./db').ProfileRow;
    Insert: import('./schemas').ProfileInput;
    Update: import('./schemas').ProfileUpdate;
  };
  partner_preferences: {
    Row: import('./db').PartnerPreferencesRow;
    Insert: import('./schemas').PartnerPreferencesInput;
    Update: import('./schemas').PartnerPreferencesUpdate;
  };
  matches: {
    Row: import('./db').MatchRow;
    Insert: import('./schemas').MatchInput;
    Update: import('./schemas').MatchUpdate;
  };
  match_explanations: {
    Row: import('./db').MatchExplanationRow;
    Insert: import('./schemas').MatchExplanationInput;
    Update: Partial<import('./schemas').MatchExplanationInput>;
  };
  match_history: {
    Row: import('./db').MatchHistoryRow;
    Insert: import('./schemas').MatchHistoryInput;
    Update: Partial<import('./schemas').MatchHistoryInput>;
  };
  match_rounds: {
    Row: import('./db').MatchRoundRow;
    Insert: import('./schemas').MatchRound;
    Update: Partial<import('./schemas').MatchRound>;
  };
}

// Helper types for database operations
export type TableRow<T extends keyof DatabaseTables> = DatabaseTables[T]['Row'];
export type TableInsert<T extends keyof DatabaseTables> = DatabaseTables[T]['Insert'];
export type TableUpdate<T extends keyof DatabaseTables> = DatabaseTables[T]['Update'];

