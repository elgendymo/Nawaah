import { resolveAppOrigin } from '@/config/origin';
import { headers } from 'next/headers';

type Fetcher = (path: string, init?: RequestInit) => Promise<Response>;

// Server-side (RSC/route handlers)
export const serverApiFetch: Fetcher = async (path, init) => {
  const base = resolveAppOrigin(headers());
  const url = new URL(path, base).toString();
  return fetch(url, {
    ...init,
    cache: 'no-store',
    headers: { ...(init?.headers ?? {}), 'x-internal': '1' },
  });
};

// Client-side (browser) – let the browser resolve relative URLs.
export const clientApiFetch: Fetcher = async (path, init) => {
  // path should be absolute to /api/... on same origin
  return fetch(path, {
    ...init,
    cache: 'no-store',
    headers: { ...(init?.headers ?? {}), 'x-internal': '1' },
  });
};

// Convenience: pick based on runtime (use only in shared code if needed)
export const apiFetch: Fetcher =
  typeof window === 'undefined' ? serverApiFetch : clientApiFetch;
