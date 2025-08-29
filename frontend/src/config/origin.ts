import { env } from './env';

export function resolveAppOrigin(headers?: Headers) {
  if (headers) {
    const proto = headers.get('x-forwarded-proto') ?? 'https';
    const host = headers.get('x-forwarded-host');
    if (host) return `${proto}://${host}`.replace(/\/+$/, '');
  }
  if (env.VERCEL_URL) return `https://${env.VERCEL_URL}`.replace(/\/+$/, '');
  if (env.NEXT_PUBLIC_APP_URL)
    return env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, '');
  throw new Error('APP ORIGIN UNRESOLVED: set NEXT_PUBLIC_APP_URL');
}
