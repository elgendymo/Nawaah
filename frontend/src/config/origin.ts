import { env } from './env';
import type { Headers } from 'next/dist/server/web/spec-extension/adapters/headers';

// SSR-safe origin resolver with strict fallbacks.
export function resolveAppOrigin(headers?: Headers) {
  // 1) Explicit override (recommended in prod): NEXT_PUBLIC_APP_URL
  if (env.NEXT_PUBLIC_APP_URL) return env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, '');
  // 2) Vercel previews/prod: VERCEL_URL is bare host, we prefix https://
  if (env.VERCEL_URL) return `https://${env.VERCEL_URL}`.replace(/\/+$/, '');
  // 3) As a last SSR fallback, infer from forwarded headers (for edge cases)
  if (headers) {
    const proto = headers.get('x-forwarded-proto') ?? 'https';
    const host  = headers.get('x-forwarded-host') ?? headers.get('host');
    if (host) return `${proto}://${host}`.replace(/\/+$/, '');
  }
  // 4) Dev-only fallback
  if (env.NODE_ENV !== 'production') return 'http://localhost:3000';
  // 5) In prod, if nothing resolved, throw hard to surface misconfig immediately
  throw new Error('APP ORIGIN UNRESOLVED: set NEXT_PUBLIC_APP_URL or VERCEL_URL');
}
