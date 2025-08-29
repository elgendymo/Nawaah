import { z } from 'zod';

// Phase 1 Profile contracts
export const Phase1ProfileRequestSchema = z.object({
  firstName: z.string().min(1).max(50),
  lastName: z.string().min(1).max(50),
  age: z.number().int().min(18).max(120),
  city: z.string().min(1).max(100),
  gender: z.enum(['male', 'female', 'other']),
});
export type Phase1ProfileRequest = z.infer<typeof Phase1ProfileRequestSchema>;

export const Phase1ProfileResponseSchema = z.object({
  ok: z.boolean(),
  next: z.enum(['phase1', 'phase2', 'dashboard']),
  errorCode: z.string().optional(),
  traceId: z.string(),
});
export type Phase1ProfileResponse = z.infer<typeof Phase1ProfileResponseSchema>;

// Phase 2 Profile contracts
export const Phase2ProfileRequestSchema = z.object({
  occupation: z.string().min(1).max(100),
  education: z.string().min(1).max(100),
  interests: z.array(z.string()).min(1).max(10),
  bio: z.string().min(10).max(500),
  lookingFor: z.enum(['friendship', 'relationship', 'networking', 'open']),
});
export type Phase2ProfileRequest = z.infer<typeof Phase2ProfileRequestSchema>;

export const Phase2ProfileResponseSchema = z.object({
  ok: z.boolean(),
  next: z.enum(['phase2', 'dashboard', 'complete']),
  errorCode: z.string().optional(),
  traceId: z.string(),
});
export type Phase2ProfileResponse = z.infer<typeof Phase2ProfileResponseSchema>;