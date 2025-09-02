/**
 * Centralized, strongly-typed error mapping with alias normalization.
 * Keeps UI messages consistent and developer ergonomics high.
 */

export const ERROR_MESSAGES = {
    // Access / code
    invalid_code: 'Invalid access code. Please check your code and try again.',
    code_already_used: 'This access code has already been used by another person.',
    code_expired: 'This access code has expired. Please contact your community manager for a new code.',

    // Eligibility / account state
    not_eligible: 'Almost there! Please complete the next step to continue.',
    account_suspended: 'Your account is suspended. Contact support for assistance.',

    // AuthN / AuthZ
    unauthorized: 'You need to sign in to access this feature.',
    forbidden: 'You don’t have permission to perform this action.',
    session_expired: 'Your session has expired. Please sign in again.',
    invalid_token: 'Your session is invalid. Please sign in again.',

    // Validation
    invalid_input: 'Please check your input and try again.',
    invalid_email: 'Please enter a valid email address.',
    invalid_phone: 'Please enter a valid phone number.',
    required_field: 'This field is required.',
    invalid_format: 'The format of your input is incorrect.',

    // Network / server
    network_error: 'Network error. Please check your connection and try again.',
    server_error: 'Something went wrong on our end. Please try again in a moment.',
    timeout_error: 'Request timed out. Please try again.',
    maintenance_mode: 'System is under maintenance. Please try again later.',
    db_down: 'Service is temporarily unavailable. Please try again later.',
    bad_request: 'We couldn’t process that request. Please try again.',

    // Rate limiting
    rate_limited: 'Too many requests. Please wait a moment and try again.',
    too_many_attempts: 'Too many attempts. Please wait before trying again.',

    // Profile / user
    profile_not_found: 'Profile not found. Please complete your profile setup.',
    user_not_found: 'User account not found. Please sign in again.',
    profile_incomplete: 'Please complete all required profile fields.',

    // Contact / persistence
    contact_save_failed: 'Failed to save contact information. Please try again.',
    email_already_exists: 'An account with this email already exists.',

    // Phase saves
    phase1_save_failed: 'Failed to save basic information. Please try again.',
    phase2_save_failed: 'Failed to save preferences. Please try again.',

    // Generic fallback
    unknown_error: 'An unexpected error occurred. Please try again.',
} as const;

export type ErrorCode = keyof typeof ERROR_MESSAGES;

/** Aliases collapse to canonical codes (keeps UI copy DRY). */
const ERROR_ALIASES: Record<string, ErrorCode> = Object.freeze({
    code_used: 'code_already_used',
    not_eligible: 'not_eligible',
    unauthenticated: 'unauthorized',
    401: 'unauthorized',
    403: 'forbidden',
    400: 'bad_request',
    408: 'timeout_error',
    409: 'server_error',
    429: 'rate_limited',
    500: 'server_error',
    502: 'server_error',
    503: 'maintenance_mode',
    504: 'timeout_error',
});

/** Normalize any backend-ish code/number/unknown into a canonical ErrorCode. */
export function normalizeErrorCode(input?: unknown): ErrorCode {
    if (input == null) return 'unknown_error';
    const raw = String(input).trim().toLowerCase();
    if ((ERROR_MESSAGES as Record<string, string>)[raw]) return raw as ErrorCode;
    if (ERROR_ALIASES[raw]) return ERROR_ALIASES[raw];
    return 'unknown_error';
}

/** Get a user-friendly error message from any code; uses fallback if needed. */
export function getErrorMessage(
    errorCode?: unknown,
    fallback: string = ERROR_MESSAGES.unknown_error
): string {
    const normalized = normalizeErrorCode(errorCode);
    return ERROR_MESSAGES[normalized] ?? fallback;
}

/** Predicate helpers */
export const isKnownErrorCode = (code: unknown): code is ErrorCode =>
    (code != null) && (String(code) in ERROR_MESSAGES || String(code) in ERROR_ALIASES);

export const getAvailableErrorCodes = (): ErrorCode[] =>
    Object.keys(ERROR_MESSAGES) as ErrorCode[];

/** Typed error response (UI-facing) */
export interface ErrorResponse {
    ok: false;
    errorCode: ErrorCode;
    message: string;
    traceId?: string;
}

/** Build a typed UI error payload. */
export function createErrorResponse(
    errorCode: unknown,
    traceId?: string,
    customMessage?: string
): ErrorResponse {
    const code = normalizeErrorCode(errorCode);
    return {
        ok: false,
        errorCode: code,
        message: customMessage || ERROR_MESSAGES[code],
        traceId,
    };
}

/** Safely extract backend code from unknown JSON/error shapes. */
export function extractBackendCode(err: unknown): string | undefined {
    // Accept common shapes: { errorCode }, { code }, { error: { code } }, Response JSON, etc.
    if (typeof err === 'object' && err) {
        const anyErr = err as any;
        return (
            anyErr.errorCode ??
            anyErr.code ??
            anyErr?.error?.code ??
            anyErr?.data?.code ??
            undefined
        );
    }
    return undefined;
}

/** Map HTTP status → canonical code (useful when only status is known). */
export function mapStatusToCode(status?: number): ErrorCode {
    if (!status) return 'unknown_error';
    return normalizeErrorCode(status);
}