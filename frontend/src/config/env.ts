import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development','test','production']).default('development'),
  VERCEL: z.string().optional(),
  VERCEL_URL: z.string().optional(), // e.g. my-app.vercel.app
  NEXT_PUBLIC_APP_URL: z.string().url().optional(), // e.g. https://nawaah.vercel.app
});

export const env = schema.parse({
  NODE_ENV: process.env.NODE_ENV,
  VERCEL: process.env.VERCEL,
  VERCEL_URL: process.env.VERCEL_URL,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
});
