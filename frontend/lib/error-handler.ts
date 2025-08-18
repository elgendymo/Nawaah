/**
 * Centralized error handling utility for consistent error management across the application
 */

export interface AppError {
  message: string;
  code?: string;
  status?: number;
  originalError?: unknown;
  context?: Record<string, any>;
}

export class ErrorHandler {
  /**
   * Parse and normalize errors from various sources (API, network, validation, etc.)
   */
  static parseError(error: unknown, defaultMessage: string = 'An unexpected error occurred'): AppError {
    // Handle null/undefined errors
    if (!error) {
      return {
        message: defaultMessage,
        code: 'UNKNOWN_ERROR'
      };
    }

    // Handle already parsed AppError
    if (this.isAppError(error)) {
      return error;
    }

    // Handle API/HTTP errors (axios, fetch, etc.)
    const apiError = this.parseApiError(error);
    if (apiError) {
      return apiError;
    }

    // Handle network errors
    const networkError = this.parseNetworkError(error);
    if (networkError) {
      return networkError;
    }

    // Handle validation errors
    const validationError = this.parseValidationError(error);
    if (validationError) {
      return validationError;
    }

    // Handle standard Error objects
    if (error instanceof Error) {
      return {
        message: error.message || defaultMessage,
        code: 'GENERIC_ERROR',
        originalError: error
      };
    }

    // Handle string errors
    if (typeof error === 'string') {
      return {
        message: error || defaultMessage,
        code: 'STRING_ERROR'
      };
    }

    // Fallback for unknown error types
    return {
      message: defaultMessage,
      code: 'UNKNOWN_ERROR',
      originalError: error
    };
  }

  /**
   * Parse API/HTTP response errors
   */
  private static parseApiError(error: any): AppError | null {
    if (!error.response) return null;

    const { status, data } = error.response;

    // Handle different status codes
    switch (status) {
      case 400:
        return {
          message: data?.error || data?.message || 'Invalid request. Please check your input.',
          code: 'BAD_REQUEST',
          status: 400,
          originalError: error
        };

      case 401:
        return {
          message: data?.error || 'Authentication required. Please log in.',
          code: 'UNAUTHORIZED',
          status: 401,
          originalError: error
        };

      case 403:
        return {
          message: data?.error || 'Access denied. You don\'t have permission for this action.',
          code: 'FORBIDDEN',
          status: 403,
          originalError: error
        };

      case 404:
        return {
          message: data?.error || 'Resource not found.',
          code: 'NOT_FOUND',
          status: 404,
          originalError: error
        };

      case 409:
        return {
          message: data?.error || 'Conflict. Resource already exists.',
          code: 'CONFLICT',
          status: 409,
          originalError: error
        };

      case 429:
        return {
          message: data?.error || 'Too many requests. Please wait a moment before trying again.',
          code: 'RATE_LIMITED',
          status: 429,
          originalError: error
        };

      case 500:
      case 502:
      case 503:
      case 504:
        return {
          message: data?.error || 'Server error. Please try again later.',
          code: 'SERVER_ERROR',
          status: status,
          originalError: error
        };

      default:
        return {
          message: data?.error || data?.message || 'An error occurred while processing your request.',
          code: 'API_ERROR',
          status: status,
          originalError: error
        };
    }
  }

  /**
   * Parse network-related errors
   */
  private static parseNetworkError(error: any): AppError | null {
    const errorCode = error.code;
    const errorMessage = error.message;

    if (errorCode === 'ERR_NETWORK' || errorMessage === 'Network Error') {
      return {
        message: 'Unable to connect to the server. Please check your internet connection and try again.',
        code: 'NETWORK_ERROR',
        originalError: error
      };
    }

    if (errorCode === 'ECONNREFUSED') {
      return {
        message: 'Server is not responding. Please try again in a moment.',
        code: 'CONNECTION_REFUSED',
        originalError: error
      };
    }

    if (errorCode === 'ETIMEDOUT' || errorMessage?.includes('timeout')) {
      return {
        message: 'Request timed out. Please try again.',
        code: 'TIMEOUT',
        originalError: error
      };
    }

    return null;
  }

  /**
   * Parse validation errors (from forms, API validation, etc.)
   */
  private static parseValidationError(error: any): AppError | null {
    if (error.response?.data?.errors && Array.isArray(error.response.data.errors)) {
      const validationMessages = error.response.data.errors
        .map((e: any) => e.msg || e.message || String(e))
        .join(', ');

      return {
        message: validationMessages,
        code: 'VALIDATION_ERROR',
        status: error.response?.status,
        originalError: error
      };
    }

    return null;
  }

  /**
   * Check if an object is already an AppError
   */
  private static isAppError(error: any): error is AppError {
    return error && typeof error.message === 'string' && typeof error.code === 'string';
  }

  /**
   * Format error for user display
   */
  static formatForUser(error: AppError): string {
    return error.message;
  }

  /**
   * Format error for logging/debugging
   */
  static formatForLogging(error: AppError): string {
    const parts = [
      `Error: ${error.message}`,
      error.code ? `Code: ${error.code}` : null,
      error.status ? `Status: ${error.status}` : null,
      error.originalError ? `Original: ${String(error.originalError)}` : null
    ].filter(Boolean);

    return parts.join(' | ');
  }

  /**
   * Create a specific error for common scenarios
   */
  static createError(message: string, code?: string, status?: number): AppError {
    return { message, code, status };
  }

  /**
   * Common error creators for specific scenarios
   */
  static accessCodeError(message?: string): AppError {
    return this.createError(
      message || 'Invalid access code. Please check and try again.',
      'INVALID_ACCESS_CODE'
    );
  }

  static registrationError(message?: string): AppError {
    return this.createError(
      message || 'Registration failed. Please try again.',
      'REGISTRATION_FAILED'
    );
  }

  static loginError(message?: string): AppError {
    return this.createError(
      message || 'Login failed. Please try again.',
      'LOGIN_FAILED'
    );
  }

  static profileError(message?: string): AppError {
    return this.createError(
      message || 'Failed to save profile. Please try again.',
      'PROFILE_SAVE_FAILED'
    );
  }

  static networkError(): AppError {
    return this.createError(
      'Unable to connect to the server. Please check your internet connection.',
      'NETWORK_ERROR'
    );
  }

  static serverError(): AppError {
    return this.createError(
      'Server error. Please try again later.',
      'SERVER_ERROR'
    );
  }
}

/**
 * Hook for consistent error handling in React components
 */
export function useErrorHandler() {
  const handleError = (error: unknown, defaultMessage?: string): AppError => {
    const parsedError = ErrorHandler.parseError(error, defaultMessage);

    // Log error for debugging (in development)
    if (process.env.NODE_ENV === 'development') {
      console.error('Error handled:', ErrorHandler.formatForLogging(parsedError));
    }

    return parsedError;
  };

  return { handleError };
}

/**
 * Utility function for quick error parsing
 */
export function parseError(error: unknown, defaultMessage?: string): AppError {
  return ErrorHandler.parseError(error, defaultMessage);
}

/**
 * Utility function to get user-friendly error message
 */
export function getErrorMessage(error: unknown, defaultMessage?: string): string {
  const parsedError = ErrorHandler.parseError(error, defaultMessage);
  return ErrorHandler.formatForUser(parsedError);
}
