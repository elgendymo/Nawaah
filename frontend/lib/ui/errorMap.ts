/**
 * Centralized error mapping for consistent user-friendly error messages
 * Maps backend error codes to friendly display text
 */

export interface ErrorMapping {
  [errorCode: string]: string;
}

export const ERROR_MESSAGES: ErrorMapping = {
  // Access code errors
  invalid_code: 'Invalid access code. Please check your code and try again.',
  code_used: 'This access code has already been used by another person.',
  code_already_used: 'This access code has already been used by another person.',
  code_expired: 'This access code has expired. Please contact support for a new code.',
  
  // Authentication errors
  unauthorized: 'You need to sign in to access this feature.',
  forbidden: 'You don\'t have permission to perform this action.',
  session_expired: 'Your session has expired. Please sign in again.',
  
  // Validation errors
  invalid_input: 'Please check your input and try again.',
  invalid_email: 'Please enter a valid email address.',
  invalid_phone: 'Please enter a valid phone number.',
  required_field: 'This field is required.',
  invalid_format: 'The format of your input is incorrect.',
  
  // Network and server errors
  network_error: 'Network error. Please check your connection and try again.',
  server_error: 'Something went wrong on our end. Please try again in a moment.',
  timeout_error: 'Request timed out. Please try again.',
  
  // Rate limiting
  rate_limited: 'Too many requests. Please wait a moment and try again.',
  too_many_attempts: 'Too many attempts. Please wait before trying again.',
  
  // Profile and user errors
  profile_not_found: 'Profile not found. Please complete your profile setup.',
  user_not_found: 'User account not found. Please sign in again.',
  profile_incomplete: 'Please complete all required profile fields.',
  
  // Contact and communication errors
  contact_save_failed: 'Failed to save contact information. Please try again.',
  email_already_exists: 'An account with this email already exists.',
  
  // Phase-specific errors
  phase1_save_failed: 'Failed to save basic information. Please try again.',
  phase2_save_failed: 'Failed to save preferences. Please try again.',
  
  // Generic fallbacks
  unknown_error: 'An unexpected error occurred. Please try again.',
  maintenance_mode: 'System is under maintenance. Please try again later.',
};

/**
 * Get user-friendly error message for a given error code
 * Falls back to generic error message if code is not found
 */
export function getErrorMessage(
  errorCode: string | undefined | null, 
  fallback: string = ERROR_MESSAGES.unknown_error || 'An error occurred'
): string {
  if (!errorCode) {
    return fallback;
  }
  
  return ERROR_MESSAGES[errorCode] || fallback;
}

/**
 * Check if an error code exists in our mapping
 */
export function isKnownErrorCode(errorCode: string): boolean {
  return errorCode in ERROR_MESSAGES;
}

/**
 * Get all available error codes
 */
export function getAvailableErrorCodes(): string[] {
  return Object.keys(ERROR_MESSAGES);
}

/**
 * Type-safe error code enum for better IntelliSense
 */
export type KnownErrorCode = keyof typeof ERROR_MESSAGES;

/**
 * Utility to create error responses with proper typing
 */
export interface ErrorResponse {
  ok: false;
  errorCode: string;
  message: string;
  traceId?: string;
}

export function createErrorResponse(
  errorCode: string, 
  traceId?: string,
  customMessage?: string
): ErrorResponse {
  return {
    ok: false,
    errorCode,
    message: customMessage || getErrorMessage(errorCode),
    traceId,
  };
}