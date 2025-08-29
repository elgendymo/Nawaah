export type Fetcher = (path: string, init?: Omit<RequestInit, 'body'> & { body?: any }) => Promise<Response>;

// Helpers for selecting the correct implementation at runtime without relying on
// `eval` or computed `require` calls which trigger critical dependency warnings
// in Next.js builds. Using static import paths allows the bundler to resolve
// the modules without complaining.

export const apiFetch: Fetcher = async (path, init) => {
  if (typeof window === 'undefined') {
    const { apiFetchServer } = await import('./apiFetch.server');
    return apiFetchServer(path, init);
  }
  const { apiFetchClient } = await import('./apiFetch.client');
  return apiFetchClient(path, init);
};

export const apiFetchServer: Fetcher = async (path, init) => {
  const { apiFetchServer } = await import('./apiFetch.server');
  return apiFetchServer(path, init);
};

export const apiFetchClient: Fetcher = async (path, init) => {
  const { apiFetchClient } = await import('./apiFetch.client');
  return apiFetchClient(path, init);
};

export { json } from './apiFetch.helpers';
