/**
 * Enhanced type definitions for service operations
 * Replaces untyped payloads with well-defined interfaces
 */

// Base types for common patterns
export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export interface TimestampedEntity {
  createdAt?: string;
  updatedAt?: string;
}

// User related types
export interface UserCreatePayload {
  email: string;
  communityPoolId: number | string;
  role?: string;
}

export interface UserUpdatePayload extends Partial<TimestampedEntity> {
  email?: string;
  isActive?: boolean;
  role?: string;
}

export interface UserAuthPayload {
  userId: string;
  email: string;
  communityPoolId?: string;
}

// Profile related types
export interface ProfilePhase1Payload {
  firstName: string;
  lastName: string;
  age: number;
  gender: 'MALE' | 'FEMALE';
  city: string;
  bio?: string;
}

export interface ProfilePhase2Payload {
  willingToRelocate?: 'YES' | 'NO' | 'MAYBE';
  prayerFrequency?: 'FIVE_TIMES_DAILY' | 'REGULARLY' | 'SOMETIMES' | 'RARELY';
  hijabView?: 'OBLIGATORY' | 'ENCOURAGED' | 'PERSONAL_CHOICE' | 'UNIMPORTANT';
  educationLevel?: 'HIGH_SCHOOL' | 'BACHELOR' | 'MASTER' | 'PHD' | 'OTHER';
  smokingView?: 'NEVER' | 'OCCASIONALLY' | 'REGULARLY';
  hasChildren?: boolean;
  wantsChildren?: boolean;
  deenRank?: number;
  familyRank?: number;
  careerRank?: number;
  financialStabilityRank?: number;
  lifestyleRank?: number;
}

export interface ProfileCompletePayload extends ProfilePhase1Payload, ProfilePhase2Payload {
  isComplete: boolean;
  completedAt?: string;
}

// Partner preferences types
export interface PartnerPreferencesPayload {
  acceptCities?: string[];
  acceptRelocate?: string[];
  acceptPrayer?: string[];
  acceptEducation?: string[];
  acceptSmoking?: string[];
  acceptHasChildren?: boolean[];
  acceptWantsChildren?: boolean[];
  ageMin?: number;
  ageMax?: number;
  importanceOverrides?: Record<string, string>;
  dealBreakers?: Record<string, boolean>;
}

// Matching types
export interface MatchingFilters {
  communityPoolId: string;
  seekerId: string;
  gender: 'MALE' | 'FEMALE';
  excludeIds?: string[];
  minScore?: number;
}

export interface MatchRecordPayload {
  id: string;
  seeker_id: string;
  candidate_id: string;
  community_pool_id: string;
  compatibility_score: number;
  compatibility_score_pct: number;
  match_round: number;
  status: 'PENDING_REVIEW' | 'ACTIVE' | 'EXPIRED' | 'DECLINED' | 'INTEREST_SHOWN';
  created_at: string;
}

export interface MatchExplanationPayload {
  id: string;
  match_id: string;
  reasons: string; // JSON stringified array
  penalties: string; // JSON stringified array
  created_at: string;
}

export interface MatchHistoryPayload {
  id: string;
  seekerId: string;
  candidateId: string;
  matchRound: number;
  score: number;
  reasons: string;
  timestamp: string;
}

// Community pool types
export interface CommunityPoolData extends BaseEntity {
  name: string;
  location: string;
  description: string;
  isActive: boolean;
}

// Access code types
export interface AccessCodeVerificationResult {
  next: 'collect_contact' | 'phase1' | 'phase2' | 'dashboard';
  authToken: string;
  progress: {
    contact: boolean;
    phase1: boolean;
    phase2: boolean;
  };
  userId: string;
  poolId?: string;
}

export interface ContactInfoPayload {
  token: string;
  email: string;
  phone?: string;
}

// Health check types
export interface HealthCheckResult {
  status: 'ok' | 'error';
  database: 'sqlite' | 'supabase';
  message?: string;
}

export interface EnhancedHealthCheckResult extends HealthCheckResult {
  timestamp: string;
  uptime: number;
  environment: string;
  version: string;
  traceId?: string;
  services?: {
    database?: {
      status: 'healthy' | 'degraded' | 'unhealthy';
      responseTime?: number;
      lastCheck?: string;
    };
    matching?: {
      status: 'healthy' | 'degraded' | 'unhealthy';
      lastRun?: string;
    };
  };
  system?: {
    memoryUsage?: NodeJS.MemoryUsage;
    loadAverage?: number[];
  };
}

// Utility types for validation
export type RequiredFields<T, K extends keyof T> = T & Required<Pick<T, K>>;

export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

export interface ServiceOperationContext {
  userId?: string;
  traceId?: string;
  operationId?: string;
  timestamp: string;
}

// Type predicates for runtime validation
export function isValidProfilePhase1(payload: unknown): payload is ProfilePhase1Payload {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    'firstName' in payload &&
    'lastName' in payload &&
    'age' in payload &&
    'gender' in payload &&
    'city' in payload &&
    typeof (payload as ProfilePhase1Payload).firstName === 'string' &&
    typeof (payload as ProfilePhase1Payload).lastName === 'string' &&
    typeof (payload as ProfilePhase1Payload).age === 'number' &&
    ['MALE', 'FEMALE'].includes((payload as ProfilePhase1Payload).gender) &&
    typeof (payload as ProfilePhase1Payload).city === 'string'
  );
}

export function isValidProfilePhase2(payload: unknown): payload is ProfilePhase2Payload {
  if (typeof payload !== 'object' || payload === null) {
    return false;
  }

  const p = payload as Partial<ProfilePhase2Payload>;

  // All fields are optional, but if present, they must be valid
  if (p.willingToRelocate && !['YES', 'NO', 'MAYBE'].includes(p.willingToRelocate)) {
    return false;
  }

  if (p.prayerFrequency && !['FIVE_TIMES_DAILY', 'REGULARLY', 'SOMETIMES', 'RARELY'].includes(p.prayerFrequency)) {
    return false;
  }

  // Note: gender is not part of ProfilePhase2Payload, removing this check

  return true;
}

export function isValidUserCreatePayload(payload: unknown): payload is UserCreatePayload {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    'email' in payload &&
    'communityPoolId' in payload &&
    typeof (payload as UserCreatePayload).email === 'string' &&
    (typeof (payload as UserCreatePayload).communityPoolId === 'string' ||
      typeof (payload as UserCreatePayload).communityPoolId === 'number')
  );
}

export function isValidMatchingFilters(filters: unknown): filters is MatchingFilters {
  return (
    typeof filters === 'object' &&
    filters !== null &&
    'communityPoolId' in filters &&
    'seekerId' in filters &&
    'gender' in filters &&
    typeof (filters as MatchingFilters).communityPoolId === 'string' &&
    typeof (filters as MatchingFilters).seekerId === 'string' &&
    ['MALE', 'FEMALE'].includes((filters as MatchingFilters).gender)
  );
}