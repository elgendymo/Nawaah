import { genId } from '@/lib/uuid';
import { ZodSchema } from 'zod';

/* ================================
 * Types & Errors
 * ============================== */

export type Fetcher = (
    path: string,
    init?: Omit<RequestInit, 'body'> & { body?: unknown }
) => Promise<Response>;

export interface ApiError extends Error {
    statusCode?: number;
    traceId?: string;
}

export class ApiValidationError extends Error implements ApiError {
    constructor(
        message: string,
        public statusCode: number = 400,
        public traceId?: string
    ) {
        super(message);
        this.name = 'ApiValidationError';
    }
}

export class ApiRequestError extends Error implements ApiError {
    constructor(
        message: string,
        public statusCode: number,
        public traceId?: string
    ) {
        super(message);
        this.name = 'ApiRequestError';
    }
}

/* ================================
 * Internals
 * ============================== */

const newTraceId = () =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : genId();

const parseJsonSafe = async (res: Response): Promise<any> => {
    // 204 No Content or empty body → undefined
    const text = await res.text().catch(() => '');
    if (!text) return undefined;
    try {
        return JSON.parse(text);
    } catch {
        // Non-JSON payload; return raw text to aid debugging (but keep client stable)
        return text;
    }
};

const buildHeaders = (init: Omit<RequestInit, 'body'> & { body?: unknown }): Headers => {
    const headers = new Headers(init.headers);

    // tracing headers
    if (!headers.has('x-trace-id')) headers.set('x-trace-id', newTraceId());
    headers.set('x-internal', '1');

    // attach bearer if not already provided
    if (!headers.has('authorization')) {
        try {
            const token =
                typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
            if (token) headers.set('authorization', `Bearer ${token}`);
        } catch {
            /* noop */
        }
    }

    return headers;
};

const resolveUrl = (path: string): string => {
    // client-only fetcher; assume window available
    const base = window.location.origin;
    return new URL(path, base).toString();
};

/* ================================
 * Low-level fetch (no throwing)
 * ============================== */

export const apiFetchClient: Fetcher = async (path, init = {}) => {
    const headers = buildHeaders(init);
    let body: RequestInit['body'] | undefined = init.body as any;

    // JSON encode plain objects (but not FormData)
    if (
        body &&
        typeof body === 'object' &&
        !(body instanceof FormData) &&
        !headers.has('Content-Type')
    ) {
        headers.set('Content-Type', 'application/json');
        body = JSON.stringify(body);
    }

    return fetch(resolveUrl(path), {
        ...init,
        headers,
        body,
        cache: 'no-store',
        // cookies MUST flow for authenticated APIs
        credentials: 'include',
    });
};

/* ================================
 * High-level helpers (typed)
 * ============================== */

export async function apiGet<T>(
    path: string,
    schema: ZodSchema<T>,
    init?: Omit<RequestInit, 'method' | 'body'>
): Promise<T> {
    const res = await apiFetchClient(path, { ...init, method: 'GET' });
    const traceId = res.headers.get('x-trace-id') || undefined;
    const data = await parseJsonSafe(res);

    // Semantics: treat 200 + NOT_ELIGIBLE as success (caller can branch on shape)
    const isNotEligible200 =
        res.status === 200 &&
        data &&
        typeof data === 'object' &&
        (data.code === 'NOT_ELIGIBLE' || data.errorCode === 'not_eligible');

    if (!res.ok && !isNotEligible200) {
        throw new ApiRequestError(
            `API request failed: ${res.status} ${res.statusText}`,
            res.status,
            traceId
        );
    }

    const parsed = schema.safeParse(data);
    if (!parsed.success) {
        throw new ApiValidationError(
            `API response validation failed: ${parsed.error.message}`,
            400,
            traceId
        );
    }
    return parsed.data;
}

export async function apiPost<TReq, TRes>(
    path: string,
    body: TReq,
    schema: ZodSchema<TRes>,
    init?: Omit<RequestInit, 'method' | 'body'>
): Promise<TRes> {
    const res = await apiFetchClient(path, { ...init, method: 'POST', body });
    const traceId = res.headers.get('x-trace-id') || undefined;

    if (!res.ok) {
        throw new ApiRequestError(
            `API request failed: ${res.status} ${res.statusText}`,
            res.status,
            traceId
        );
    }

    const data = await parseJsonSafe(res);
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
        throw new ApiValidationError(
            `API response validation failed: ${parsed.error.message}`,
            400,
            traceId
        );
    }
    return parsed.data;
}

export async function apiPut<TReq, TRes>(
    path: string,
    body: TReq,
    schema: ZodSchema<TRes>,
    init?: Omit<RequestInit, 'method' | 'body'>
): Promise<TRes> {
    const res = await apiFetchClient(path, { ...init, method: 'PUT', body });
    const traceId = res.headers.get('x-trace-id') || undefined;

    if (!res.ok) {
        throw new ApiRequestError(
            `API request failed: ${res.status} ${res.statusText}`,
            res.status,
            traceId
        );
    }

    const data = await parseJsonSafe(res);
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
        throw new ApiValidationError(
            `API response validation failed: ${parsed.error.message}`,
            400,
            traceId
        );
    }
    return parsed.data;
}

export async function apiDelete<T = void>(
    path: string,
    schema?: ZodSchema<T>,
    init?: Omit<RequestInit, 'method' | 'body'>
): Promise<T extends void ? void : T> {
    const res = await apiFetchClient(path, { ...init, method: 'DELETE' });
    const traceId = res.headers.get('x-trace-id') || undefined;

    if (!res.ok) {
        throw new ApiRequestError(
            `API request failed: ${res.status} ${res.statusText}`,
            res.status,
            traceId
        );
    }

    if (!schema) {
        // 204/empty success path
        return undefined as T extends void ? void : T;
    }

    const data = await parseJsonSafe(res);
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
        throw new ApiValidationError(
            `API response validation failed: ${parsed.error.message}`,
            400,
            traceId
        );
    }
    return parsed.data as T extends void ? void : T;
}

/* ================================
 * Shape guards
 * ============================== */

export function isNotEligible(
    v: any
): v is { code: 'NOT_ELIGIBLE'; next: 'contact' | 'phase1' | 'phase2'; message?: string; traceId?: string } {
    return (
        v &&
        typeof v === 'object' &&
        (v.code === 'NOT_ELIGIBLE' || v.errorCode === 'not_eligible') &&
        typeof v.next === 'string'
    );
}