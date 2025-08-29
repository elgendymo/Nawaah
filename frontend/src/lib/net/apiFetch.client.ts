export type Fetcher = (path: string, init?: RequestInit) => Promise<Response>;

export const apiFetchClient: Fetcher = async (path, init) => {
  const base = process.env.NEXT_PUBLIC_APP_URL;
  const url = base ? new URL(path, base).toString() : path;
  return fetch(url, {
    ...init,
    cache: 'no-store',
    headers: { ...(init?.headers ?? {}), 'x-internal': '1' },
  });
};
