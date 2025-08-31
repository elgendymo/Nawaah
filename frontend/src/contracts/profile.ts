import { z } from 'zod';

// Phase 1 Profile contracts
export const Phase1ProfileRequestSchema = z.object({
  firstName: z.string().min(1).max(50),
  lastName: z.string().min(1).max(50),
  age: z.number().int().min(18).max(120),
  city: z.string().min(1).max(100),
  gender: z.enum(['male', 'female', 'other']),
  bio: z.string().max(500).optional(),
  willingToRelocate: z.enum(['yes', 'no', 'maybe']),
  prayerFrequency: z.enum(['5_times', '4_times', '3_times', '2_times', '1_time', 'irregular']),
  hijabView: z.enum(['required', 'preferred', 'optional', 'not_required']),
  educationLevel: z.enum(['high_school', 'some_college', 'bachelors', 'masters', 'phd', 'trade_school']),
  smokingView: z.enum(['never', 'rarely', 'socially', 'regularly']),
  hasChildren: z.boolean(),
  wantsChildren: z.boolean(),
});
export type Phase1ProfileRequest = z.infer<typeof Phase1ProfileRequestSchema>;

export const Phase1ProfileResponseSchema = z.object({
  message: z.string(),
  profile: z.any(),
});
export type Phase1ProfileResponse = z.infer<typeof Phase1ProfileResponseSchema>;

// Phase 2 Profile contracts
export const Phase2ProfileRequestSchema = z.object({
  deenRank: z.number().int().min(1).max(5),
  familyRank: z.number().int().min(1).max(5),
  careerRank: z.number().int().min(1).max(5),
  financialStabilityRank: z.number().int().min(1).max(5),
  lifestyleRank: z.number().int().min(1).max(5),
});
export type Phase2ProfileRequest = z.infer<typeof Phase2ProfileRequestSchema>;

export const Phase2ProfileResponseSchema = z.object({
  message: z.string(),
  profile: z.any(),
});
export type Phase2ProfileResponse = z.infer<typeof Phase2ProfileResponseSchema>;
