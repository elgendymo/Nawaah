import { genId } from '@/lib/uuid';
import { ZodSchema } from 'zod';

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

export const apiFetchClient: Fetcher = async (path, init = {}) => {
  const base = window.location.origin;
  const url = new URL(path, base).toString();
  const headers = new Headers(init.headers);
  headers.set('x-internal', '1');
  headers.set('x-trace-id', (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : genId()));
  // Attach bearer auth token if present
  if (!headers.has('authorization')) {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
      if (token) {
        headers.set('authorization', `Bearer ${token}`);
      }
    } catch {}
  }
  
  let body: string | FormData | undefined;
  if (init.body && typeof init.body === 'object' && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(init.body);
  } else {
    body = init.body as string | FormData | undefined;
  }
  
  return fetch(url, {
    ...init,
    headers,
    body,
    cache: 'no-store',
    // cookies MUST flow both ways for authenticated APIs
    credentials: 'include'
  });
};

/**
 * Type-safe GET request with Zod validation
 */
export async function apiGet<T>(
  path: string, 
  schema: ZodSchema<T>,
  init?: Omit<RequestInit, 'method' | 'body'>
): Promise<T> {
  const response = await apiFetchClient(path, { ...init, method: 'GET' });
  const data = await response.json();
  
  // Handle NOT_ELIGIBLE responses as successful 200s, not errors
  if (response.status === 200 && data && typeof data === 'object' && 
      (data.errorCode === 'not_eligible' || data.code === 'NOT_ELIGIBLE')) {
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
  
  if (!response.ok) {
    const traceId = response.headers.get('x-trace-id') || undefined;
    throw new ApiRequestError(
      `API request failed: ${response.status} ${response.statusText}`,
      response.status,
      traceId
    );
  }
  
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
 * Type-safe POST request with request/response Zod validation
 */
export async function apiPost<TReq, TRes>(
  path: string,
  body: TReq,
  schema: ZodSchema<TRes>,
  init?: Omit<RequestInit, 'method' | 'body'>
): Promise<TRes> {
  const response = await apiFetchClient(path, {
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
 * Type-safe PUT request with request/response Zod validation
 */
export async function apiPut<TReq, TRes>(
  path: string,
  body: TReq,
  schema: ZodSchema<TRes>,
  init?: Omit<RequestInit, 'method' | 'body'>
): Promise<TRes> {
  const response = await apiFetchClient(path, {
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
 * Type-safe DELETE request with optional response validation
 */
export async function apiDelete<T = void>(
  path: string,
  schema?: ZodSchema<T>,
  init?: Omit<RequestInit, 'method' | 'body'>
): Promise<T extends void ? void : T> {
  const response = await apiFetchClient(path, { ...init, method: 'DELETE' });
  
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

/**
 * Helper function to check if API response indicates user is not eligible
 */
export function isNotEligible(response: any): response is { code: 'NOT_ELIGIBLE'; next: string; message: string; traceId: string; ok: false } {
  return (
    response &&
    typeof response === 'object' &&
    (response.code === 'NOT_ELIGIBLE' || response.errorCode === 'not_eligible') &&
    typeof response.next === 'string' &&
    response.ok === false
  );
}
