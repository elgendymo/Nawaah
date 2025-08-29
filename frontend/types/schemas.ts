/**
 * Zod schemas for database validation
 * These provide runtime type checking and validation
 */

import { z } from 'zod';

// Base schemas for reusable patterns
const UUIDSchema = z.string().uuid();
const TimestampSchema = z.string().datetime();
const PositiveIntegerSchema = z.number().int().positive();
const ScoreSchema = z.number().min(0).max(100);
const RankingSchema = z.number().int().min(1).max(5);

// Community Pool Schema
export const CommunityPoolSchema = z.object({
  id: PositiveIntegerSchema,
  name: z.string().min(1).max(255),
  location: z.string().max(255).nullable(),
  description: z.string().nullable(),
  created_at: TimestampSchema,
  updated_at: TimestampSchema,
});

export type CommunityPool = z.infer<typeof CommunityPoolSchema>;

// Access Code Schema
export const AccessCodeSchema = z.object({
  id: PositiveIntegerSchema,
  code: z.string().min(1).max(50).toLowerCase(),
  owner_user_id: z.string().nullable(),
  is_used: z.boolean().default(false),
  used_at: TimestampSchema.nullable(),
  use_count: z.number().int().min(0).default(0),
  reusable: z.boolean().default(false),
  revoked: z.boolean().default(false),
  expires_at: TimestampSchema.nullable(),
  last_used_at: TimestampSchema.nullable(),
  community_pool_id: PositiveIntegerSchema.nullable(),
  created_at: TimestampSchema,
  updated_at: TimestampSchema,
});

export type AccessCode = z.infer<typeof AccessCodeSchema>;

// User Schema
export const UserSchema = z.object({
  id: UUIDSchema,
  email: z.string().email().max(255),
  phone: z.string().max(20).nullable(),
  community_pool_id: PositiveIntegerSchema.nullable(),
  is_active: z.boolean().default(true),
  role: z.string().default('SEEKER'),
  created_at: TimestampSchema,
  updated_at: TimestampSchema,
});

export type User = z.infer<typeof UserSchema>;

// Enums for Profile constraints
export const GenderEnum = z.enum(['MALE', 'FEMALE']);
export const RelocationEnum = z.enum(['YES', 'NO', 'MAYBE']);
export const PrayerFrequencyEnum = z.enum(['5_TIMES', '4_TIMES', '3_TIMES', '2_TIMES', '1_TIME', 'IRREGULAR']);
export const HijabViewEnum = z.enum(['REQUIRED', 'PREFERRED', 'OPTIONAL', 'NOT_REQUIRED']);
export const EducationLevelEnum = z.enum(['HIGH_SCHOOL', 'SOME_COLLEGE', 'BACHELORS', 'MASTERS', 'PHD', 'TRADE_SCHOOL']);
export const SmokingViewEnum = z.enum(['NEVER', 'RARELY', 'SOCIALLY', 'REGULARLY']);

// Profile Schema
export const ProfileSchema = z.object({
  id: UUIDSchema,
  user_id: UUIDSchema,
  first_name: z.string().min(1).max(50).nullable(),
  last_name: z.string().min(1).max(50).nullable(),
  age: z.number().int().min(18).max(100).nullable(),
  gender: GenderEnum.nullable(),
  city: z.string().max(100).nullable(),
  bio: z.string().max(1000).nullable(),
  willing_to_relocate: RelocationEnum.nullable(),
  prayer_frequency: PrayerFrequencyEnum.nullable(),
  hijab_view: HijabViewEnum.nullable(),
  education_level: EducationLevelEnum.nullable(),
  smoking_view: SmokingViewEnum.nullable(),
  has_children: z.boolean().default(false),
  wants_children: z.boolean().default(false),
  deen_rank: RankingSchema.nullable(),
  family_rank: RankingSchema.nullable(),
  career_rank: RankingSchema.nullable(),
  financial_stability_rank: RankingSchema.nullable(),
  lifestyle_rank: RankingSchema.nullable(),
  is_complete: z.boolean().default(false),
  completed_at: TimestampSchema.nullable(),
  created_at: TimestampSchema,
  updated_at: TimestampSchema,
});

export type Profile = z.infer<typeof ProfileSchema>;

// Partner Preferences Schema
export const PartnerPreferencesSchema = z.object({
  id: UUIDSchema,
  user_id: UUIDSchema,
  accept_cities: z.any().nullable(), // JSONB - could be more specific with array schema
  accept_relocate: z.any().nullable(), // JSONB
  accept_prayer: z.any().nullable(), // JSONB
  accept_education: z.any().nullable(), // JSONB
  accept_smoking: z.any().nullable(), // JSONB
  accept_has_children: z.any().nullable(), // JSONB
  accept_wants_children: z.any().nullable(), // JSONB
  age_min: z.number().int().min(18).max(100).nullable(),
  age_max: z.number().int().min(18).max(100).nullable(),
  importance_overrides: z.any().nullable(), // JSONB
  deal_breakers: z.any().nullable(), // JSONB
  created_at: TimestampSchema,
  updated_at: TimestampSchema,
}).refine((data) => {
  // Validate age_max >= age_min if both are provided
  if (data.age_min !== null && data.age_max !== null) {
    return data.age_max >= data.age_min;
  }
  return true;
}, {
  message: "age_max must be greater than or equal to age_min",
  path: ["age_max"],
});

export type PartnerPreferences = z.infer<typeof PartnerPreferencesSchema>;

// Match Status Enum
export const MatchStatusEnum = z.enum(['PENDING_REVIEW', 'VIEWED', 'INTERESTED', 'PASSED', 'MATCHED']);

// Match Schema
export const MatchSchema = z.object({
  id: UUIDSchema,
  seeker_id: UUIDSchema,
  candidate_id: UUIDSchema,
  match_round: PositiveIntegerSchema,
  status: MatchStatusEnum.default('PENDING_REVIEW'),
  compatibility_score_pct: ScoreSchema.nullable(),
  created_at: TimestampSchema,
  updated_at: TimestampSchema,
}).refine((data) => {
  // Ensure seeker_id and candidate_id are different
  return data.seeker_id !== data.candidate_id;
}, {
  message: "seeker_id and candidate_id must be different",
  path: ["candidate_id"],
});

export type Match = z.infer<typeof MatchSchema>;

// Match Explanation Schema
export const MatchExplanationSchema = z.object({
  id: UUIDSchema,
  match_id: UUIDSchema,
  explanation: z.string().max(2000).nullable(),
  created_at: TimestampSchema,
  updated_at: TimestampSchema,
});

export type MatchExplanation = z.infer<typeof MatchExplanationSchema>;

// Match History Schema
export const MatchHistorySchema = z.object({
  id: UUIDSchema,
  seeker_id: UUIDSchema,
  candidate_id: UUIDSchema,
  compatibility_score: ScoreSchema.nullable(),
  match_round: PositiveIntegerSchema,
  reasons: z.string().max(2000).nullable(),
  created_at: TimestampSchema,
}).refine((data) => {
  // Ensure seeker_id and candidate_id are different
  return data.seeker_id !== data.candidate_id;
}, {
  message: "seeker_id and candidate_id must be different",
  path: ["candidate_id"],
});

export type MatchHistory = z.infer<typeof MatchHistorySchema>;

// Match Round Schema
export const MatchRoundSchema = z.object({
  seeker_id: UUIDSchema,
  match_round: PositiveIntegerSchema,
  updated_at: TimestampSchema,
});

export type MatchRound = z.infer<typeof MatchRoundSchema>;

// Base schema definitions (before refinement)
const BasePartnerPreferencesSchema = z.object({
  id: UUIDSchema,
  user_id: UUIDSchema,
  accept_cities: z.any().nullable(), // JSONB - could be more specific with array schema
  accept_relocate: z.any().nullable(), // JSONB
  accept_prayer: z.any().nullable(), // JSONB
  accept_education: z.any().nullable(), // JSONB
  accept_smoking: z.any().nullable(), // JSONB
  accept_has_children: z.any().nullable(), // JSONB
  accept_wants_children: z.any().nullable(), // JSONB
  age_min: z.number().int().min(18).max(100).nullable(),
  age_max: z.number().int().min(18).max(100).nullable(),
  importance_overrides: z.any().nullable(), // JSONB
  deal_breakers: z.any().nullable(), // JSONB
  created_at: TimestampSchema,
  updated_at: TimestampSchema,
});

const BaseMatchSchema = z.object({
  id: UUIDSchema,
  seeker_id: UUIDSchema,
  candidate_id: UUIDSchema,
  match_round: PositiveIntegerSchema,
  status: MatchStatusEnum.default('PENDING_REVIEW'),
  compatibility_score_pct: ScoreSchema.nullable(),
  created_at: TimestampSchema,
  updated_at: TimestampSchema,
});

const BaseMatchHistorySchema = z.object({
  id: UUIDSchema,
  seeker_id: UUIDSchema,
  candidate_id: UUIDSchema,
  compatibility_score: ScoreSchema.nullable(),
  match_round: PositiveIntegerSchema,
  reasons: z.string().max(2000).nullable(),
  created_at: TimestampSchema,
});

// Input schemas for API validation (without auto-generated fields)
export const AccessCodeInputSchema = AccessCodeSchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
});

export const UserInputSchema = UserSchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
});

export const ProfileInputSchema = ProfileSchema.omit({
  id: true,
  user_id: true,
  created_at: true,
  updated_at: true,
});

export const PartnerPreferencesInputSchema = BasePartnerPreferencesSchema.omit({
  id: true,
  user_id: true,
  created_at: true,
  updated_at: true,
});

export const MatchInputSchema = BaseMatchSchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
});

export const MatchExplanationInputSchema = MatchExplanationSchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
});

export const MatchHistoryInputSchema = BaseMatchHistorySchema.omit({
  id: true,
  created_at: true,
});

// Update schemas for PATCH operations (all fields optional except IDs)
export const ProfileUpdateSchema = ProfileInputSchema.partial();
export const PartnerPreferencesUpdateSchema = PartnerPreferencesInputSchema.partial();
export const MatchUpdateSchema = MatchInputSchema.omit({ seeker_id: true, candidate_id: true, match_round: true }).partial();

// Export input types
export type AccessCodeInput = z.infer<typeof AccessCodeInputSchema>;
export type UserInput = z.infer<typeof UserInputSchema>;
export type ProfileInput = z.infer<typeof ProfileInputSchema>;
export type PartnerPreferencesInput = z.infer<typeof PartnerPreferencesInputSchema>;
export type MatchInput = z.infer<typeof MatchInputSchema>;
export type MatchExplanationInput = z.infer<typeof MatchExplanationInputSchema>;
export type MatchHistoryInput = z.infer<typeof MatchHistoryInputSchema>;

// Export update types
export type ProfileUpdate = z.infer<typeof ProfileUpdateSchema>;
export type PartnerPreferencesUpdate = z.infer<typeof PartnerPreferencesUpdateSchema>;
export type MatchUpdate = z.infer<typeof MatchUpdateSchema>;

// Schema registry for dynamic validation
export const SchemaRegistry = {
  CommunityPool: CommunityPoolSchema,
  AccessCode: AccessCodeSchema,
  User: UserSchema,
  Profile: ProfileSchema,
  PartnerPreferences: PartnerPreferencesSchema,
  Match: MatchSchema,
  MatchExplanation: MatchExplanationSchema,
  MatchHistory: MatchHistorySchema,
  MatchRound: MatchRoundSchema,
} as const;