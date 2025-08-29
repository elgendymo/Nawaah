import { z } from 'zod';

export const VerifyAccessRequestSchema = z.object({
  code: z.string().trim().toLowerCase(),
});
export type VerifyAccessRequest = z.infer<typeof VerifyAccessRequestSchema>;

export const VerifyAccessNext = z.enum(['collect_contact', 'phase1', 'phase2', 'dashboard']);
export type VerifyAccessNext = z.infer<typeof VerifyAccessNext>;

export const VerifyAccessErrorCode = z.enum([
  'invalid_code',
  'code_used',
  'suspended',
  'rate_limited',
  'server_error',
]);
export type VerifyAccessErrorCode = z.infer<typeof VerifyAccessErrorCode>;

export const VerifyAccessResponseSchema = z.object({
  ok: z.boolean(),
  next: VerifyAccessNext,
  errorCode: VerifyAccessErrorCode.optional(),
  traceId: z.string(),
});
export type VerifyAccessResponse = z.infer<typeof VerifyAccessResponseSchema>;
