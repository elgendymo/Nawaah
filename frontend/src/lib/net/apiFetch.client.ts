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
        public traceId?: string,
        public errorCode?: string,
        public errorBody?: unknown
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
    const text = await res.text().catch(() => '');
    if (!text) return undefined;
    try {
        return JSON.parse(text);
    } catch {
        return text;
    }
};

const parseError = async (res: Response) => {
    const traceId = res.headers.get('x-trace-id') ?? undefined;
    let errorCode: string | undefined;
    let message: string | undefined;
    let errorBody: unknown;

    try {
        errorBody = await res.clone().json();
        if (errorBody && typeof errorBody === 'object') {
            const o = errorBody as any;
            if (typeof o.errorCode === 'string') errorCode = o.errorCode;
            if (typeof o.message === 'string') message = o.message;
        }
    } catch {
        try {
            message = await res.text();
        } catch {
            /* noop */
        }
    }

    const finalMessage =
        message || `API request failed: ${res.status} ${res.statusText}`;

    return { traceId, errorCode, message: finalMessage, errorBody };
};

const buildHeaders = (init: Omit<RequestInit, 'body'> & { body?: unknown }): Headers => {
    const headers = new Headers(init.headers);

    if (!headers.has('x-trace-id')) headers.set('x-trace-id', newTraceId());
    headers.set('x-internal', '1');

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
    const base = window.location.origin;
    return new URL(path, base).toString();
};

/* ================================
 * Low-level fetch (no throwing)
 * ============================== */

export const apiFetchClient: Fetcher = async (path, init = {}) => {
    const headers = buildHeaders(init);
    let body: RequestInit['body'] | undefined = init.body as any;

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

    if (!res.ok) {
        const err = await parseError(res);
        throw new ApiRequestError(err.message, res.status, err.traceId, err.errorCode, err.errorBody);
    }

    const data = await parseJsonSafe(res);
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
        const traceId = res.headers.get('x-trace-id') || undefined;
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

    if (!res.ok) {
        const err = await parseError(res);
        throw new ApiRequestError(err.message, res.status, err.traceId, err.errorCode, err.errorBody);
    }

    const data = await parseJsonSafe(res);
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
        const traceId = res.headers.get('x-trace-id') || undefined;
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

    if (!res.ok) {
        const err = await parseError(res);
        throw new ApiRequestError(err.message, res.status, err.traceId, err.errorCode, err.errorBody);
    }

    const data = await parseJsonSafe(res);
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
        const traceId = res.headers.get('x-trace-id') || undefined;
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

    if (!res.ok) {
        const err = await parseError(res);
        throw new ApiRequestError(err.message, res.status, err.traceId, err.errorCode, err.errorBody);
    }

    if (!schema) {
        return undefined as T extends void ? void : T;
    }

    const data = await parseJsonSafe(res);
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
        const traceId = res.headers.get('x-trace-id') || undefined;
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