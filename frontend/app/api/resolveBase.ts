import { headers } from 'next/headers';

export async function resolveBaseUrl(): Promise<string> {
  const h = await headers();
  const host =
    h.get('x-forwarded-host') ||
    process.env.VERCEL_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost';
  const proto = h.get('x-forwarded-proto') || 'https';
  return host.startsWith('http') ? host : `${proto}://${host}`;
}
