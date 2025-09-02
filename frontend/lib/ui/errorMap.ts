/**
 * Centralized, strongly-typed error mapping with alias normalization.
 * Keeps UI messages consistent and developer ergonomics high.
 */

import { ErrorCode } from '../constants/errorCodes';

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
    // Authentication & Authorization
    [ErrorCode.UNAUTHORIZED]: 'You need to sign in to access this feature.',
    [ErrorCode.INVALID_CODE]: 'Invalid access code. Please check your code and try again.',
    [ErrorCode.CODE_EXPIRED]: 'This access code has expired. Please contact your community manager for a new code.',
    [ErrorCode.CODE_ALREADY_USED]: 'This access code has already been used by another person.',
    [ErrorCode.SESSION_EXPIRED]: 'Your session has expired. Please sign in again.',
    [ErrorCode.INVALID_TOKEN]: 'Your session is invalid. Please sign in again.',
    
    // Forbidden
    [ErrorCode.FORBIDDEN]: 'You don\'t have permission to perform this action.',
    [ErrorCode.ACCOUNT_SUSPENDED]: 'Your account is suspended. Contact support for assistance.',
    
    // Bad Request
    [ErrorCode.INVALID_INPUT]: 'Please check your input and try again.',
    [ErrorCode.INVALID_EMAIL]: 'Please enter a valid email address.',
    [ErrorCode.INVALID_PHONE]: 'Please enter a valid phone number.',
    [ErrorCode.REQUIRED_FIELD]: 'This field is required.',
    [ErrorCode.INVALID_FORMAT]: 'The format of your input is incorrect.',
    [ErrorCode.BAD_REQUEST]: 'We couldn\'t process that request. Please try again.',
    
    // Conflict
    [ErrorCode.EMAIL_ALREADY_EXISTS]: 'An account with this email already exists.',
    [ErrorCode.RESOURCE_CONFLICT]: 'This resource already exists or conflicts with another.',
    
    // Not Found
    [ErrorCode.NOT_FOUND]: 'The requested resource was not found.',
    [ErrorCode.PROFILE_NOT_FOUND]: 'Profile not found. Please complete your profile setup.',
    [ErrorCode.USER_NOT_FOUND]: 'User account not found. Please sign in again.',
    
    // Rate Limiting
    [ErrorCode.RATE_LIMITED]: 'Too many requests. Please wait a moment and try again.',
    [ErrorCode.TOO_MANY_ATTEMPTS]: 'Too many attempts. Please wait before trying again.',
    
    // Server Errors
    [ErrorCode.SERVER_ERROR]: 'Something went wrong on our end. Please try again in a moment.',
    [ErrorCode.DATABASE_ERROR]: 'Database error. Please try again later.',
    [ErrorCode.CONTACT_SAVE_FAILED]: 'Failed to save contact information. Please try again.',
    [ErrorCode.PHASE1_SAVE_FAILED]: 'Failed to save basic information. Please try again.',
    [ErrorCode.PHASE2_SAVE_FAILED]: 'Failed to save preferences. Please try again.',
    [ErrorCode.UNKNOWN_ERROR]: 'An unexpected error occurred. Please try again.',
    
    // Service Unavailable
    [ErrorCode.MAINTENANCE_MODE]: 'System is under maintenance. Please try again later.',
    [ErrorCode.DB_DOWN]: 'Service is temporarily unavailable. Please try again later.',
    [ErrorCode.SERVICE_UNAVAILABLE]: 'Service is currently unavailable. Please try again later.',
    
    // Timeout
    [ErrorCode.TIMEOUT_ERROR]: 'Request timed out. Please try again.',
    [ErrorCode.GATEWAY_TIMEOUT]: 'Gateway timeout. Please try again later.',
    
    // Special Cases
    [ErrorCode.NOT_ELIGIBLE]: 'Almost there! Please complete the next step to continue.',
    [ErrorCode.PROFILE_INCOMPLETE]: 'Please complete all required profile fields.',
} as const;

/** Aliases collapse to canonical codes (keeps UI copy DRY). */
const ERROR_ALIASES: Record<string, ErrorCode> = Object.freeze({
    // Legacy string aliases
    code_used: ErrorCode.CODE_ALREADY_USED,
    unauthenticated: ErrorCode.UNAUTHORIZED,
    network_error: ErrorCode.SERVER_ERROR,
    
    // HTTP status code aliases
    '400': ErrorCode.BAD_REQUEST,
    '401': ErrorCode.UNAUTHORIZED,
    '403': ErrorCode.FORBIDDEN,
    '404': ErrorCode.NOT_FOUND,
    '408': ErrorCode.TIMEOUT_ERROR,
    '409': ErrorCode.RESOURCE_CONFLICT,
    '429': ErrorCode.RATE_LIMITED,
    '500': ErrorCode.SERVER_ERROR,
    '502': ErrorCode.SERVER_ERROR,
    '503': ErrorCode.MAINTENANCE_MODE,
    '504': ErrorCode.GATEWAY_TIMEOUT,
});

/** Normalize any backend-ish code/number/unknown into a canonical ErrorCode. */
export function normalizeErrorCode(input?: unknown): ErrorCode {
    if (input == null) return ErrorCode.UNKNOWN_ERROR;
    
    // Check if it's already a valid ErrorCode enum value
    if (Object.values(ErrorCode).includes(input as ErrorCode)) {
        return input as ErrorCode;
    }
    
    const raw = String(input).trim().toLowerCase();
    
    // Check if it's a known error code (case-insensitive)
    const enumKey = Object.keys(ErrorCode).find(
        key => ErrorCode[key as keyof typeof ErrorCode].toLowerCase() === raw
    );
    if (enumKey) {
        return ErrorCode[enumKey as keyof typeof ErrorCode];
    }
    
    // Check aliases
    if (ERROR_ALIASES[raw]) return ERROR_ALIASES[raw];
    
    return ErrorCode.UNKNOWN_ERROR;
}

/** Get a user-friendly error message from any code; uses fallback if needed. */
export function getErrorMessage(
    errorCode?: unknown,
    fallback: string = ERROR_MESSAGES[ErrorCode.UNKNOWN_ERROR]
): string {
    const normalized = normalizeErrorCode(errorCode);
    return ERROR_MESSAGES[normalized] ?? fallback;
}

/** Predicate helpers */
export const isKnownErrorCode = (code: unknown): code is ErrorCode =>
    Object.values(ErrorCode).includes(code as ErrorCode) || 
    String(code).toLowerCase() in ERROR_ALIASES;

export const getAvailableErrorCodes = (): ErrorCode[] =>
    Object.values(ErrorCode);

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
    if (!status) return ErrorCode.UNKNOWN_ERROR;
    return normalizeErrorCode(status);
}