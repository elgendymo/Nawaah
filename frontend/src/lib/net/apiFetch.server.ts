import { resolveBaseUrl } from '@/app/api/resolveBase';

export type Fetcher = (path: string, init?: RequestInit) => Promise<Response>;

export const apiFetchServer: Fetcher = async (path, init) => {
  const base = await resolveBaseUrl();
  const url = new URL(path, base).toString();
  return fetch(url, {
    ...init,
    cache: 'no-store',
    headers: { ...(init?.headers ?? {}), 'x-internal': '1' },
  });
};
