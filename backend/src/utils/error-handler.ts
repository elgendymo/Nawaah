/**
 * Centralized error handling utility for backend API routes
 */

import { Response, Request, NextFunction, RequestHandler } from 'express';
import { ValidationError } from 'express-validator';

export interface ApiError {
  message: string;
  code: string;
  status: number;
  details?: unknown;
  validationErrors?: ValidationError[];
}

// Define the error response payload type to avoid using `any`
interface ErrorResponsePayload {
  error: string;
  code: string;
  errors?: ValidationError[];
  details?: unknown;
}

export class BackendErrorHandler {
  /**
   * Send standardized error response
   */
  static sendError(res: Response, error: ApiError): void {
    const response: ErrorResponsePayload = {
      error: error.message,
      code: error.code
    };

    // Include validation errors if present
    if (error.validationErrors && error.validationErrors.length > 0) {
      response.errors = error.validationErrors;
    }

    // Include details in development mode only
    if (process.env.NODE_ENV === 'development' && error.details) {
      response.details = error.details;
    }

    res.status(error.status).json(response);
  }

  /**
   * Handle validation errors from express-validator
   */
  static validationError(errors: ValidationError[]): ApiError {
    return {
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      status: 400,
      validationErrors: errors
    };
  }

  /**
   * Handle authentication errors
   */
  static authenticationError(message: string = 'Authentication failed'): ApiError {
    return {
      message,
      code: 'AUTHENTICATION_ERROR',
      status: 401
    };
  }

  /**
   * Handle authorization errors
   */
  static authorizationError(message: string = 'Access denied'): ApiError {
    return {
      message,
      code: 'AUTHORIZATION_ERROR',
      status: 403
    };
  }

  /**
   * Handle not found errors
   */
  static notFoundError(resource: string = 'Resource'): ApiError {
    return {
      message: `${resource} not found`,
      code: 'NOT_FOUND',
      status: 404
    };
  }

  /**
   * Handle conflict errors (duplicate resources)
   */
  static conflictError(message: string = 'Resource already exists'): ApiError {
    return {
      message,
      code: 'CONFLICT',
      status: 409
    };
  }

  /**
   * Handle server errors
   */
  static serverError(message: string = 'Internal server error', details?: unknown): ApiError {
    return {
      message,
      code: 'INTERNAL_SERVER_ERROR',
      status: 500,
      details
    };
  }

  /**
   * Handle database errors
   */
  static databaseError(message: string = 'Database operation failed', details?: unknown): ApiError {
    return {
      message,
      code: 'DATABASE_ERROR',
      status: 500,
      details
    };
  }

  /**
   * Handle bad request errors
   */
  static badRequestError(message: string = 'Bad request'): ApiError {
    return {
      message,
      code: 'BAD_REQUEST',
      status: 400
    };
  }

  /**
   * Parse unknown errors into standardized format
   */
  static parseError(error: unknown, defaultMessage: string = 'An error occurred'): ApiError {
    // Handle already formatted ApiError
    if (this.isApiError(error)) {
      return error;
    }

    // Handle standard Error objects
    if (error instanceof Error) {
      // Handle specific database/common errors heuristically (safe generic messages)
      if (error.message.includes('UNIQUE constraint failed')) {
        return this.conflictError('Resource already exists');
      }

      if (error.message.includes('NOT NULL constraint failed')) {
        return this.badRequestError('Required field is missing');
      }

      if (error.message.includes('FOREIGN KEY constraint failed')) {
        return this.badRequestError('Invalid reference to related resource');
      }

      // Prisma known error class name, fallback to generic server error message
      if ((error as { constructor: { name?: string } }).constructor?.name === 'PrismaClientKnownRequestError') {
        return this.databaseError('Database operation failed', error.message);
      }

      // Generic error handling
      return this.serverError(error.message || defaultMessage, error);
    }

    // Handle string errors
    if (typeof error === 'string') {
      return this.serverError(error);
    }

    // Fallback for unknown error types
    return this.serverError(defaultMessage, error);
  }

  /**
   * Check if an object is already an ApiError
   */
  private static isApiError(error: unknown): error is ApiError {
    const candidate = error as Partial<ApiError> | null | undefined;
    return !!candidate &&
           typeof candidate.message === 'string' &&
           typeof candidate.code === 'string' &&
           typeof candidate.status === 'number';
  }

  /**
   * Middleware wrapper for async route handlers
   */
  static asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown> | void): RequestHandler {
    return (req, res, next) => {
      Promise.resolve(fn(req, res, next)).catch((error: unknown) => {
        const apiError = this.parseError(error);
        this.sendError(res, apiError);
      });
    };
  }

  /**
   * Create specific error types for common scenarios
   */
  static accessCodeError(message: string = 'Invalid access code'): ApiError {
    return {
      message,
      code: 'INVALID_ACCESS_CODE',
      status: 400
    };
  }

  static registrationError(message: string = 'Registration failed'): ApiError {
    return {
      message,
      code: 'REGISTRATION_FAILED',
      status: 400
    };
  }
}

/**
 * Common error response shortcuts
 */
export const ErrorResponses = {
  validation: (res: Response, errors: ValidationError[]) =>
    BackendErrorHandler.sendError(res, BackendErrorHandler.validationError(errors)),

  unauthorized: (res: Response, message?: string) =>
    BackendErrorHandler.sendError(res, BackendErrorHandler.authenticationError(message)),

  forbidden: (res: Response, message?: string) =>
    BackendErrorHandler.sendError(res, BackendErrorHandler.authorizationError(message)),

  notFound: (res: Response, resource?: string) =>
    BackendErrorHandler.sendError(res, BackendErrorHandler.notFoundError(resource))
};
