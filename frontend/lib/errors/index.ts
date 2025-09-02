/**
 * Centralized Error Handling System
 * 
 * This module provides consistent error handling across the entire application
 * with user-friendly messages, standardized error codes, and proper logging.
 */

import { genId } from '@/lib/uuid';

// Centralized error codes enum
export enum ErrorCode {
  // Access & Authentication
  INVALID_CODE = 'invalid_code',
  CODE_USED = 'code_used', 
  CODE_ALREADY_USED = 'code_already_used',
  ACCOUNT_SUSPENDED = 'account_suspended',
  NOT_ELIGIBLE = 'not_eligible',
  UNAUTHORIZED = 'unauthorized',
  FORBIDDEN = 'forbidden',
  
  // Network & Server
  NETWORK_ERROR = 'network_error',
  SERVER_ERROR = 'server_error',
  TIMEOUT = 'timeout',
  RATE_LIMITED = 'rate_limited',
  
  // Validation & Input
  INVALID_INPUT = 'invalid_input',
  VALIDATION_ERROR = 'validation_error',
  MISSING_REQUIRED_FIELD = 'missing_required_field',
  
  // Profile & Data
  PROFILE_INCOMPLETE = 'profile_incomplete',
  PROFILE_SAVE_ERROR = 'profile_save_error',
  USER_NOT_FOUND = 'user_not_found',
  
  // Generic
  UNKNOWN_ERROR = 'unknown_error',
  NOT_FOUND = 'not_found',
  CONFLICT = 'conflict',
}

// User-friendly error messages map
export const ErrorMessages: Record<ErrorCode, string> = {
  // Access & Authentication
  [ErrorCode.INVALID_CODE]: "That code doesn't look right. Please check and try again.",
  [ErrorCode.CODE_USED]: "This code has already been used. If you've been here before, try going to your dashboard.",
  [ErrorCode.CODE_ALREADY_USED]: "This code has already been used. If you've been here before, try going to your dashboard.",
  [ErrorCode.ACCOUNT_SUSPENDED]: "Your account is currently suspended. Please contact your community organizer for assistance.",
  [ErrorCode.NOT_ELIGIBLE]: "Your profile isn't eligible yet. Please complete the required steps.",
  [ErrorCode.UNAUTHORIZED]: "Please sign in to continue.",
  [ErrorCode.FORBIDDEN]: "You don't have permission to access this resource.",
  
  // Network & Server
  [ErrorCode.NETWORK_ERROR]: "Unable to connect. Please check your internet connection and try again.",
  [ErrorCode.SERVER_ERROR]: "Something went wrong on our end. Please try again in a moment.",
  [ErrorCode.TIMEOUT]: "The request timed out. Please try again.",
  [ErrorCode.RATE_LIMITED]: "Too many attempts. Please wait a moment before trying again.",
  
  // Validation & Input
  [ErrorCode.INVALID_INPUT]: "Please check your information and try again.",
  [ErrorCode.VALIDATION_ERROR]: "Please check the highlighted fields and try again.",
  [ErrorCode.MISSING_REQUIRED_FIELD]: "Please fill in all required fields.",
  
  // Profile & Data
  [ErrorCode.PROFILE_INCOMPLETE]: "Please complete your profile to continue.",
  [ErrorCode.PROFILE_SAVE_ERROR]: "Unable to save your profile. Please try again.",
  [ErrorCode.USER_NOT_FOUND]: "User account not found. Please contact support.",
  
  // Generic
  [ErrorCode.UNKNOWN_ERROR]: "An unexpected error occurred. Please try again.",
  [ErrorCode.NOT_FOUND]: "The requested resource was not found.",
  [ErrorCode.CONFLICT]: "This action conflicts with existing data. Please try again.",
};

// Standard API response types
export interface ApiResponse<T = any> {
  ok: boolean;
  data?: T;
  next?: string;
  errorCode?: ErrorCode;
  message?: string;
  traceId: string;
}

export interface ApiError {
  errorCode: ErrorCode;
  message: string;
  traceId: string;
  context?: Record<string, any>;
}

// Error creation utilities
export class ErrorFactory {
  /**
   * Create a standardized API error response
   */
  static createErrorResponse(
    errorCode: ErrorCode,
    traceId?: string,
    customMessage?: string,
    next?: string
  ): ApiResponse {
    return {
      ok: false,
      errorCode,
      message: customMessage || ErrorMessages[errorCode],
      next: next || 'collect_contact',
      traceId: traceId || genId(),
    };
  }
  
  /**
   * Create a successful API response
   */
  static createSuccessResponse<T>(
    data?: T,
    next?: string,
    traceId?: string
  ): ApiResponse<T> {
    return {
      ok: true,
      data,
      next,
      traceId: traceId || genId(),
    };
  }
  
  /**
   * Get user-friendly message for an error code
   */
  static getMessage(errorCode: ErrorCode | string): string {
    if (typeof errorCode === 'string' && errorCode in ErrorMessages) {
      return ErrorMessages[errorCode as ErrorCode];
    }
    return ErrorMessages[ErrorCode.UNKNOWN_ERROR];
  }
  
  /**
   * Check if an error code is valid
   */
  static isValidErrorCode(code: string): code is ErrorCode {
    return Object.values(ErrorCode).includes(code as ErrorCode);
  }
  
  /**
   * Map legacy error codes to new ones
   */
  static mapLegacyErrorCode(legacyCode: string): ErrorCode {
    const legacyMap: Record<string, ErrorCode> = {
      'invalid_access_code': ErrorCode.INVALID_CODE,
      'access_code_used': ErrorCode.CODE_USED,
      'suspended': ErrorCode.ACCOUNT_SUSPENDED,
      'account_suspended': ErrorCode.ACCOUNT_SUSPENDED,
      'auth_required': ErrorCode.UNAUTHORIZED,
      'access_denied': ErrorCode.FORBIDDEN,
    };
    
    return legacyMap[legacyCode] || (this.isValidErrorCode(legacyCode) ? legacyCode as ErrorCode : ErrorCode.UNKNOWN_ERROR);
  }
}

// Helper functions for common error scenarios
export const CommonErrors = {
  invalidAccessCode: (traceId?: string) => 
    ErrorFactory.createErrorResponse(ErrorCode.INVALID_CODE, traceId),
    
  codeAlreadyUsed: (traceId?: string) => 
    ErrorFactory.createErrorResponse(ErrorCode.CODE_ALREADY_USED, traceId, undefined, 'dashboard'),
    
  accountSuspended: (traceId?: string) =>
    ErrorFactory.createErrorResponse(ErrorCode.ACCOUNT_SUSPENDED, traceId),

  notEligible: (traceId?: string, next?: string) => ({
    ok: false,
    code: 'NOT_ELIGIBLE',
    next: next || 'contact',
    message: ErrorMessages[ErrorCode.NOT_ELIGIBLE],
    traceId: traceId || genId(),
  }),
    
  networkError: (traceId?: string) => 
    ErrorFactory.createErrorResponse(ErrorCode.NETWORK_ERROR, traceId),
    
  serverError: (traceId?: string) => 
    ErrorFactory.createErrorResponse(ErrorCode.SERVER_ERROR, traceId),
    
  unauthorized: (traceId?: string) => 
    ErrorFactory.createErrorResponse(ErrorCode.UNAUTHORIZED, traceId),
    
  validationError: (traceId?: string, customMessage?: string) => 
    ErrorFactory.createErrorResponse(ErrorCode.VALIDATION_ERROR, traceId, customMessage),
    
  rateLimited: (traceId?: string) => 
    ErrorFactory.createErrorResponse(ErrorCode.RATE_LIMITED, traceId),
};

// Type guards
export function isApiResponse(obj: any): obj is ApiResponse {
  return obj && typeof obj === 'object' && 'ok' in obj && 'traceId' in obj;
}

export function isErrorResponse(obj: any): obj is ApiResponse {
  return isApiResponse(obj) && obj.ok === false;
}

export function isSuccessResponse(obj: any): obj is ApiResponse {
  return isApiResponse(obj) && obj.ok === true;
}