import { headers } from 'next/headers';

export type Fetcher = (path: string, init?: RequestInit) => Promise<Response>;

export const apiFetchServer: Fetcher = async (path, init) => {
  const hdrs = headers();
  const proto = hdrs.get('x-forwarded-proto') ?? 'https';
  const host = hdrs.get('x-forwarded-host');
  const base =
    (host ? `${proto}://${host}` : null) ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null) ||
    process.env.NEXT_PUBLIC_APP_URL ||
    '';
  const url = new URL(path, base).toString();
  return fetch(url, {
    ...init,
    cache: 'no-store',
    headers: { ...(init?.headers ?? {}), 'x-internal': '1' },
  });
};

