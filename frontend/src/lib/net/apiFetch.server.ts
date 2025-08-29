import { headers as nextHeaders } from 'next/headers';
import { randomUUID } from 'crypto';
import { resolveAppOrigin } from '@/config/origin';

export type Fetcher = (path: string, init?: Omit<RequestInit, 'body'> & { body?: any }) => Promise<Response>;

export const apiFetchServer: Fetcher = async (path, init = {}) => {
  const incoming = await nextHeaders();
  const base = resolveAppOrigin(incoming);
  const url = new URL(path, base).toString();
  const headers = new Headers(init.headers);
  const traceId = incoming.get('x-trace-id') ?? randomUUID();
  headers.set('x-internal', '1');
  headers.set('x-trace-id', traceId);
  const cookie = incoming.get('cookie');
  if (cookie && !headers.has('cookie')) headers.set('cookie', cookie);
  let body = init.body as any;
  if (body && typeof body === 'object' && !(body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(body);
  }
  return fetch(url, { ...init, headers, body, cache: 'no-store' });
};
