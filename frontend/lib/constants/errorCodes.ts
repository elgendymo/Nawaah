/**
 * Standardized error codes for API responses
 * These map to specific HTTP status codes and user-facing messages
 */

export enum ErrorCode {
  // Authentication & Authorization (401)
  UNAUTHORIZED = 'unauthorized',
  INVALID_CODE = 'invalid_code',
  CODE_EXPIRED = 'code_expired',
  CODE_ALREADY_USED = 'code_already_used',
  SESSION_EXPIRED = 'session_expired',
  INVALID_TOKEN = 'invalid_token',
  
  // Forbidden (403)
  FORBIDDEN = 'forbidden',
  ACCOUNT_SUSPENDED = 'account_suspended',
  
  // Bad Request (400)
  INVALID_INPUT = 'invalid_input',
  INVALID_EMAIL = 'invalid_email',
  INVALID_PHONE = 'invalid_phone',
  REQUIRED_FIELD = 'required_field',
  INVALID_FORMAT = 'invalid_format',
  BAD_REQUEST = 'bad_request',
  
  // Conflict (409)
  EMAIL_ALREADY_EXISTS = 'email_already_exists',
  RESOURCE_CONFLICT = 'resource_conflict',
  
  // Not Found (404)
  NOT_FOUND = 'not_found',
  PROFILE_NOT_FOUND = 'profile_not_found',
  USER_NOT_FOUND = 'user_not_found',
  
  // Rate Limiting (429)
  RATE_LIMITED = 'rate_limited',
  TOO_MANY_ATTEMPTS = 'too_many_attempts',
  
  // Server Errors (500)
  SERVER_ERROR = 'server_error',
  DATABASE_ERROR = 'database_error',
  CONTACT_SAVE_FAILED = 'contact_save_failed',
  PHASE1_SAVE_FAILED = 'phase1_save_failed',
  PHASE2_SAVE_FAILED = 'phase2_save_failed',
  UNKNOWN_ERROR = 'unknown_error',
  
  // Service Unavailable (503)
  MAINTENANCE_MODE = 'maintenance_mode',
  DB_DOWN = 'db_down',
  SERVICE_UNAVAILABLE = 'service_unavailable',
  
  // Timeout (408/504)
  TIMEOUT_ERROR = 'timeout_error',
  GATEWAY_TIMEOUT = 'gateway_timeout',
  
  // Special Cases (200 with error state)
  NOT_ELIGIBLE = 'not_eligible',
  PROFILE_INCOMPLETE = 'profile_incomplete',
}

/**
 * Map error codes to HTTP status codes
 */
export const ErrorCodeToStatus: Record<ErrorCode, number> = {
  // 400 Bad Request
  [ErrorCode.INVALID_INPUT]: 400,
  [ErrorCode.INVALID_EMAIL]: 400,
  [ErrorCode.INVALID_PHONE]: 400,
  [ErrorCode.REQUIRED_FIELD]: 400,
  [ErrorCode.INVALID_FORMAT]: 400,
  [ErrorCode.BAD_REQUEST]: 400,
  
  // 401 Unauthorized
  [ErrorCode.UNAUTHORIZED]: 401,
  [ErrorCode.INVALID_CODE]: 401,
  [ErrorCode.CODE_EXPIRED]: 401,
  [ErrorCode.CODE_ALREADY_USED]: 401,
  [ErrorCode.SESSION_EXPIRED]: 401,
  [ErrorCode.INVALID_TOKEN]: 401,
  
  // 403 Forbidden
  [ErrorCode.FORBIDDEN]: 403,
  [ErrorCode.ACCOUNT_SUSPENDED]: 403,
  
  // 404 Not Found
  [ErrorCode.NOT_FOUND]: 404,
  [ErrorCode.PROFILE_NOT_FOUND]: 404,
  [ErrorCode.USER_NOT_FOUND]: 404,
  
  // 409 Conflict
  [ErrorCode.EMAIL_ALREADY_EXISTS]: 409,
  [ErrorCode.RESOURCE_CONFLICT]: 409,
  
  // 429 Too Many Requests
  [ErrorCode.RATE_LIMITED]: 429,
  [ErrorCode.TOO_MANY_ATTEMPTS]: 429,
  
  // 500 Internal Server Error
  [ErrorCode.SERVER_ERROR]: 500,
  [ErrorCode.DATABASE_ERROR]: 500,
  [ErrorCode.CONTACT_SAVE_FAILED]: 500,
  [ErrorCode.PHASE1_SAVE_FAILED]: 500,
  [ErrorCode.PHASE2_SAVE_FAILED]: 500,
  [ErrorCode.UNKNOWN_ERROR]: 500,
  
  // 503 Service Unavailable
  [ErrorCode.MAINTENANCE_MODE]: 503,
  [ErrorCode.DB_DOWN]: 503,
  [ErrorCode.SERVICE_UNAVAILABLE]: 503,
  
  // 408/504 Timeout
  [ErrorCode.TIMEOUT_ERROR]: 408,
  [ErrorCode.GATEWAY_TIMEOUT]: 504,
  
  // 200 OK (special cases)
  [ErrorCode.NOT_ELIGIBLE]: 200,
  [ErrorCode.PROFILE_INCOMPLETE]: 200,
};

/**
 * Standard API error response shape
 */
export interface ApiErrorResponse {
  ok: false;
  errorCode: ErrorCode;
  message: string;
  traceId: string;
}

/**
 * Standard API success response shape
 */
export interface ApiSuccessResponse<T = any> {
  ok: true;
  data?: T;
  next?: string;
  traceId: string;
}

/**
 * Helper to create error response with proper status code
 */
export function createErrorResponse(
  errorCode: ErrorCode,
  message: string,
  traceId: string
): { response: ApiErrorResponse; status: number } {
  return {
    response: {
      ok: false,
      errorCode,
      message,
      traceId,
    },
    status: ErrorCodeToStatus[errorCode] || 500,
  };
}