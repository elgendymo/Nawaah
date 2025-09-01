import { z } from 'zod';

export const ContactUpsertRequestSchema = z.object({
  email: z.string().email().optional(),
  phone: z.string().optional(),
});
export type ContactUpsertRequest = z.infer<typeof ContactUpsertRequestSchema>;

export const ContactUpsertResponseSchema = z.object({
  ok: z.boolean(),
  next: z.enum(['collect_contact', 'phase1', 'phase2', 'dashboard']),
  errorCode: z.string().optional(),
  traceId: z.string(),
});
export type ContactUpsertResponse = z.infer<typeof ContactUpsertResponseSchema>;
