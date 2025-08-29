import { randomUUID } from 'crypto';

export type Fetcher = (path: string, init?: Omit<RequestInit, 'body'> & { body?: any }) => Promise<Response>;

export const apiFetchClient: Fetcher = async (path, init = {}) => {
  const base = window.location.origin;
  const url = new URL(path, base).toString();
  const headers = new Headers(init.headers);
  headers.set('x-internal', '1');
  headers.set('x-trace-id', (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : randomUUID()));
  let body = init.body as any;
  if (body && typeof body === 'object' && !(body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(body);
  }
  return fetch(url, { ...init, headers, body, cache: 'no-store' });
};
