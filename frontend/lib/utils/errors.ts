/**
 * Error type guards and utility functions for safe error handling
 */

import { PostgrestError } from '@supabase/supabase-js';
import { logger } from '@/lib/logging';

/**
 * Type guard for Axios errors
 */
export function isAxiosError(error: unknown): error is {
  isAxiosError: true;
  response?: {
    status: number;
    statusText: string;
    data?: any;
    headers?: Record<string, string>;
  };
  request?: any;
  message: string;
  code?: string;
  config?: {
    url?: string;
    method?: string;
  };
} {
  return (
    typeof error === 'object' &&
    error !== null &&
    'isAxiosError' in error &&
    (error as any).isAxiosError === true
  );
}

/**
 * Type guard for Postgrest/Supabase errors
 */
export function isPostgrestError(error: unknown): error is PostgrestError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    'details' in error &&
    'hint' in error &&
    'code' in error &&
    typeof (error as any).code === 'string'
  );
}

/**
 * Type guard for standard Error objects
 */
export function isError(error: unknown): error is Error {
  return error instanceof Error;
}

/**
 * Type guard for errors with a code property
 */
export function hasErrorCode(error: unknown): error is { code: string; message?: string } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as any).code === 'string'
  );
}

/**
 * Type guard for errors with a message property
 */
export function hasErrorMessage(error: unknown): error is { message: string } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof (error as any).message === 'string'
  );
}

/**
 * Extract error code from various error types
 */
export function getErrorCode(error: unknown): string | undefined {
  if (isPostgrestError(error)) {
    return error.code;
  }
  
  if (isAxiosError(error)) {
    return error.code || error.response?.status?.toString();
  }
  
  if (hasErrorCode(error)) {
    return error.code;
  }
  
  return undefined;
}

/**
 * Extract error message from various error types
 */
export function getErrorMessage(error: unknown): string {
  if (isPostgrestError(error)) {
    return error.message;
  }
  
  if (isAxiosError(error)) {
    return error.response?.data?.message || error.message;
  }
  
  if (isError(error)) {
    return error.message;
  }
  
  if (hasErrorMessage(error)) {
    return error.message;
  }
  
  return 'An unknown error occurred';
}

/**
 * Get HTTP status code from error
 */
export function getErrorStatus(error: unknown): number | undefined {
  if (isAxiosError(error)) {
    return error.response?.status;
  }
  
  if (isPostgrestError(error)) {
    // Postgrest errors don't have HTTP status, but we can map common codes
    const codeMap: Record<string, number> = {
      '23505': 409, // unique_violation
      '23503': 400, // foreign_key_violation
      '23502': 400, // not_null_violation
      '22P02': 400, // invalid_text_representation
      '42703': 400, // undefined_column
      '42P01': 500, // undefined_table
      'PGRST301': 404, // not found
      'PGRST204': 404, // no rows
    };
    return codeMap[error.code];
  }
  
  return undefined;
}

/**
 * Sanitize error for logging (remove sensitive data)
 */
export function sanitizeErrorForLogging(error: unknown): Record<string, any> {
  const sanitized: Record<string, any> = {
    type: error?.constructor?.name || 'Unknown',
    message: getErrorMessage(error),
    code: getErrorCode(error),
  };
  
  if (isAxiosError(error)) {
    sanitized.url = error.config?.url;
    sanitized.method = error.config?.method;
    sanitized.status = error.response?.status;
    // Don't log request/response bodies or headers as they may contain sensitive data
  }
  
  if (isPostgrestError(error)) {
    sanitized.hint = error.hint;
    // Don't log details as it may contain sensitive data
  }
  
  if (isError(error) && error.stack) {
    // Only include first 3 lines of stack trace
    sanitized.stack = error.stack.split('\n').slice(0, 3).join('\n');
  }
  
  return sanitized;
}

/**
 * Map error to user-friendly message
 */
export function mapErrorToUserMessage(error: unknown, fallback: string = 'An error occurred. Please try again.'): string {
  const code = getErrorCode(error);
  const status = getErrorStatus(error);
  
  // Map common error codes to user-friendly messages
  const errorMap: Record<string, string> = {
    // Network errors
    'ECONNREFUSED': 'Unable to connect to the server. Please check your connection.',
    'ETIMEDOUT': 'Request timed out. Please try again.',
    'ENOTFOUND': 'Server not found. Please check your connection.',
    'ENETUNREACH': 'Network unreachable. Please check your connection.',
    
    // Database errors
    '23505': 'This record already exists.',
    '23503': 'Related record not found.',
    '23502': 'Required information is missing.',
    '22P02': 'Invalid data format.',
    '42703': 'Invalid field name.',
    'PGRST301': 'Record not found.',
    'PGRST204': 'No matching records found.',
    
    // Auth errors
    'invalid_grant': 'Invalid credentials. Please try again.',
    'invalid_token': 'Your session has expired. Please sign in again.',
    'unauthorized': 'You need to sign in to access this feature.',
    'forbidden': 'You don\'t have permission to perform this action.',
  };
  
  // Check error code mapping
  if (code && errorMap[code]) {
    return errorMap[code];
  }
  
  // Check HTTP status codes
  if (status) {
    switch (status) {
      case 400:
        return 'Invalid request. Please check your input.';
      case 401:
        return 'Please sign in to continue.';
      case 403:
        return 'You don\'t have permission to perform this action.';
      case 404:
        return 'The requested resource was not found.';
      case 409:
        return 'This action conflicts with existing data.';
      case 429:
        return 'Too many requests. Please wait a moment and try again.';
      case 500:
      case 502:
      case 503:
        return 'Server error. Please try again later.';
      case 504:
        return 'Request timed out. Please try again.';
      default:
        if (status >= 400 && status < 500) {
          return 'Request error. Please check your input.';
        }
        if (status >= 500) {
          return 'Server error. Please try again later.';
        }
    }
  }
  
  return fallback;
}

/**
 * Log error with appropriate level and sanitization
 */
export function logError(
  message: string,
  error: unknown,
  context?: Record<string, any>
): void {
  const sanitized = sanitizeErrorForLogging(error);
  const status = getErrorStatus(error);
  
  // Determine log level based on error type
  if (status && status >= 500) {
    logger.error(message, { ...context, error: sanitized }, error);
  } else if (status && status >= 400) {
    logger.warn(message, { ...context, error: sanitized });
  } else {
    logger.error(message, { ...context, error: sanitized }, error);
  }
}

/**
 * Standard error handler for catch blocks
 */
export function handleError(
  error: unknown,
  context: {
    operation: string;
    fallbackMessage?: string;
    logContext?: Record<string, any>;
  }
): { message: string; code?: string } {
  // Log the error with context
  logError(`Error in ${context.operation}`, error, context.logContext);
  
  // Return user-friendly message
  return {
    message: mapErrorToUserMessage(error, context.fallbackMessage),
    code: getErrorCode(error),
  };
}