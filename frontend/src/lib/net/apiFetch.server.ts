import { headers } from 'next/headers';

export type Fetcher = (path: string, init?: RequestInit) => Promise<Response>;

async function resolveBase(): Promise<string> {
  const h = await headers();
  const host =
    h.get('x-forwarded-host') ||
    process.env.VERCEL_URL ||
    process.env.NEXT_PUBLIC_APP_URL;
  if (!host) throw new Error('ORIGIN_MISSING');
  const proto = h.get('x-forwarded-proto') || 'https';
  return host.startsWith('http') ? host : `${proto}://${host}`;
}

export const apiFetchServer: Fetcher = async (path, init) => {
  const base = await resolveBase();
  const url = new URL(path, base).toString();
  return fetch(url, {
    ...init,
    cache: 'no-store',
    headers: { ...(init?.headers ?? {}), 'x-internal': '1' },
  });
};
