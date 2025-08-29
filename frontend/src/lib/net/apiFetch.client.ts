export type Fetcher = (path: string, init?: RequestInit) => Promise<Response>;

function resolveBase(): string {
  const base = process.env.NEXT_PUBLIC_APP_URL;
  if (!base) throw new Error('NEXT_PUBLIC_APP_URL not set');
  return base;
}

export const apiFetchClient: Fetcher = async (path, init) => {
  const url = new URL(path, resolveBase()).toString();
  return fetch(url, {
    ...init,
    cache: 'no-store',
    headers: { ...(init?.headers ?? {}), 'x-internal': '1' },
  });
};
