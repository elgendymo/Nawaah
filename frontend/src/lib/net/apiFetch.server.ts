import { cookies as nextCookies, headers as nextHeaders } from 'next/headers';
import { genId } from '@/lib/uuid';
import { z, ZodSchema } from 'zod';
import { resolveAppOrigin } from '@/config/origin';

export type Fetcher = (path: string, init?: Omit<RequestInit, 'body'> & { body?: unknown }) => Promise<Response>;

interface ApiError extends Error {
  statusCode?: number;
  traceId?: string;
}

class ApiValidationError extends Error implements ApiError {
  constructor(
    message: string, 
    public statusCode: number = 400,
    public traceId?: string
  ) {
    super(message);
    this.name = 'ApiValidationError';
  }
}

class ApiRequestError extends Error implements ApiError {
  constructor(
    message: string, 
    public statusCode: number,
    public traceId?: string
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

export const apiFetchServer: Fetcher = async (path, init = {}) => {
  const incoming = await nextHeaders();
  const base = resolveAppOrigin(incoming);
  const url = new URL(path, base).toString();
  const headers = new Headers(init.headers);
  const traceId = incoming.get('x-trace-id') ?? genId();
  headers.set('x-internal', '1');
  headers.set('x-trace-id', traceId);

  const cookieStore = await nextCookies();
  const cookieToken = cookieStore.get('auth_token')?.value;
  if (cookieToken && !headers.has('authorization')) {
    headers.set('authorization', `Bearer ${cookieToken}`);
  } else {
    const forwardedAuth = incoming.get('authorization') || incoming.get('Authorization') || '';
    if (forwardedAuth && !headers.has('authorization')) {
      headers.set('authorization', forwardedAuth);
    }
  }

  let body: string | FormData | undefined;
  if (init.body && typeof init.body === 'object' && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(init.body);
  } else {
    body = init.body as string | FormData | undefined;
  }

  return fetch(url, { ...init, headers, body, cache: 'no-store', credentials: 'omit' });
};

/**
 * Type-safe GET request with Zod validation (server-side)
 */
export async function apiGet<T>(
  path: string, 
  schema: ZodSchema<T>,
  init?: Omit<RequestInit, 'method' | 'body'>
): Promise<T> {
  const response = await apiFetchServer(path, { ...init, method: 'GET' });
  
  if (!response.ok) {
    const traceId = response.headers.get('x-trace-id') || undefined;
    throw new ApiRequestError(
      `API request failed: ${response.status} ${response.statusText}`,
      response.status,
      traceId
    );
  }
  
  const data = await response.json();
  const validation = schema.safeParse(data);
  
  if (!validation.success) {
    const traceId = response.headers.get('x-trace-id') || undefined;
    throw new ApiValidationError(
      `API response validation failed: ${validation.error.message}`,
      400,
      traceId
    );
  }
  
  return validation.data;
}

/**
 * Type-safe POST request with request/response Zod validation (server-side)
 */
export async function apiPost<TReq, TRes>(
  path: string,
  body: TReq,
  schema: ZodSchema<TRes>,
  init?: Omit<RequestInit, 'method' | 'body'>
): Promise<TRes> {
  const response = await apiFetchServer(path, {
    ...init,
    method: 'POST',
    body
  });
  
  if (!response.ok) {
    const traceId = response.headers.get('x-trace-id') || undefined;
    throw new ApiRequestError(
      `API request failed: ${response.status} ${response.statusText}`,
      response.status,
      traceId
    );
  }
  
  const data = await response.json();
  const validation = schema.safeParse(data);
  
  if (!validation.success) {
    const traceId = response.headers.get('x-trace-id') || undefined;
    throw new ApiValidationError(
      `API response validation failed: ${validation.error.message}`,
      400,
      traceId
    );
  }
  
  return validation.data;
}

/**
 * Type-safe PUT request with request/response Zod validation (server-side)
 */
export async function apiPut<TReq, TRes>(
  path: string,
  body: TReq,
  schema: ZodSchema<TRes>,
  init?: Omit<RequestInit, 'method' | 'body'>
): Promise<TRes> {
  const response = await apiFetchServer(path, {
    ...init,
    method: 'PUT',
    body
  });
  
  if (!response.ok) {
    const traceId = response.headers.get('x-trace-id') || undefined;
    throw new ApiRequestError(
      `API request failed: ${response.status} ${response.statusText}`,
      response.status,
      traceId
    );
  }
  
  const data = await response.json();
  const validation = schema.safeParse(data);
  
  if (!validation.success) {
    const traceId = response.headers.get('x-trace-id') || undefined;
    throw new ApiValidationError(
      `API response validation failed: ${validation.error.message}`,
      400,
      traceId
    );
  }
  
  return validation.data;
}

/**
 * Type-safe DELETE request with optional response validation (server-side)
 */
export async function apiDelete<T = void>(
  path: string,
  schema?: ZodSchema<T>,
  init?: Omit<RequestInit, 'method' | 'body'>
): Promise<T extends void ? void : T> {
  const response = await apiFetchServer(path, { ...init, method: 'DELETE' });
  
  if (!response.ok) {
    const traceId = response.headers.get('x-trace-id') || undefined;
    throw new ApiRequestError(
      `API request failed: ${response.status} ${response.statusText}`,
      response.status,
      traceId
    );
  }
  
  if (!schema) {
    return undefined as T extends void ? void : T;
  }
  
  const data = await response.json();
  const validation = schema.safeParse(data);
  
  if (!validation.success) {
    const traceId = response.headers.get('x-trace-id') || undefined;
    throw new ApiValidationError(
      `API response validation failed: ${validation.error.message}`,
      400,
      traceId
    );
  }
  
  return validation.data as T extends void ? void : T;
}
