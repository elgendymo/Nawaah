import { z } from 'zod';
import { ErrorCode } from '@/lib/constants/errorCodes';

export const ContactUpsertRequestSchema = z.object({
  email: z.string().email(),
  phone: z.string().optional(),
});
export type ContactUpsertRequest = z.infer<typeof ContactUpsertRequestSchema>;

// Success-only schema - errors are handled via HTTP status codes
export const ContactUpsertResponseSchema = z.object({
  ok: z.literal(true),
  next: z.literal('phase1'),
  traceId: z.string(),
});
export type ContactUpsertResponse = z.infer<typeof ContactUpsertResponseSchema>;
