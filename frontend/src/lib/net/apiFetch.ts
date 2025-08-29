export type { Fetcher } from './apiFetch.server';

export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  if (typeof window === 'undefined') {
    const { apiFetchServer } = await import('./apiFetch.server');
    return apiFetchServer(path, init);
  }
  const { apiFetchClient } = await import('./apiFetch.client');
  return apiFetchClient(path, init);
}

export async function json<T>(res: Response): Promise<T> {
  return (res.json() as Promise<T>);
}
