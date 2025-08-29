import { env } from './env';
import type { Headers } from 'next/dist/server/web/spec-extension/adapters/headers';

// SSR-safe origin resolver with strict fallbacks.
export function resolveAppOrigin(headers?: Headers) {
  if (headers) {
    const proto = headers.get('x-forwarded-proto') ?? 'https';
    const host = headers.get('x-forwarded-host') ?? headers.get('host');
    if (host) return `${proto}://${host}`.replace(/\/+$/, '');
  }
  if (env.VERCEL_URL) return `https://${env.VERCEL_URL}`.replace(/\/+$/, '');
  if (env.NEXT_PUBLIC_APP_URL) return env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, '');
  throw new Error('APP ORIGIN UNRESOLVED: set NEXT_PUBLIC_APP_URL');
}
