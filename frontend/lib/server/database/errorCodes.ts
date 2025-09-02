/**
 * Standardized database error codes and handling
 * Provides consistent error responses across SQLite and Supabase implementations
 */

export const DB_ERROR_CODES = {
  // Access code errors
  INVALID_CODE: 'invalid_code',
  CODE_ALREADY_USED: 'code_already_used', 
  CODE_EXPIRED: 'code_expired',
  CODE_REVOKED: 'code_revoked',
  
  // User errors
  USER_NOT_FOUND: 'user_not_found',
  USER_SUSPENDED: 'account_suspended',
  USER_INACTIVE: 'user_inactive',
  EMAIL_ALREADY_EXISTS: 'email_already_exists',
  
  // Profile errors
  PROFILE_NOT_FOUND: 'profile_not_found',
  PROFILE_INCOMPLETE: 'profile_incomplete',
  INVALID_PROFILE_DATA: 'invalid_profile_data',
  
  // Authentication errors
  INVALID_TOKEN: 'invalid_token',
  TOKEN_EXPIRED: 'token_expired',
  UNAUTHORIZED: 'unauthorized',
  
  // Database errors
  DB_CONNECTION_FAILED: 'db_connection_failed',
  DB_QUERY_FAILED: 'db_query_failed',
  DB_CONSTRAINT_VIOLATION: 'db_constraint_violation',
  
  // General errors
  SERVER_ERROR: 'server_error',
  UNKNOWN_ERROR: 'unknown_error',
  VALIDATION_ERROR: 'validation_error',
  MISSING_REQUIRED_FIELD: 'missing_required_field',
} as const;

export type DatabaseErrorCode = typeof DB_ERROR_CODES[keyof typeof DB_ERROR_CODES];

/**
 * Maps various database-specific errors to standardized codes
 */
export class ErrorMapper {
  static mapSupabaseError(error: any): DatabaseErrorCode {
    if (!error) return DB_ERROR_CODES.UNKNOWN_ERROR;
    
    const message = error.message?.toLowerCase() || '';
    const code = error.code?.toLowerCase() || '';
    
    // PostgreSQL/Supabase specific error mapping
    if (message.includes('duplicate key') || message.includes('unique constraint')) {
      return DB_ERROR_CODES.EMAIL_ALREADY_EXISTS;
    }
    
    if (message.includes('foreign key') || code === '23503') {
      return DB_ERROR_CODES.DB_CONSTRAINT_VIOLATION;
    }
    
    if (message.includes('permission denied') || code === '42501') {
      return DB_ERROR_CODES.UNAUTHORIZED;
    }
    
    if (message.includes('invalid_code')) {
      return DB_ERROR_CODES.INVALID_CODE;
    }
    
    if (message.includes('code_already_used') || message.includes('already_used')) {
      return DB_ERROR_CODES.CODE_ALREADY_USED;
    }
    
    if (message.includes('account_suspended')) {
      return DB_ERROR_CODES.USER_SUSPENDED;
    }
    
    return DB_ERROR_CODES.DB_QUERY_FAILED;
  }
  
  static mapSQLiteError(error: any): DatabaseErrorCode {
    if (!error) return DB_ERROR_CODES.UNKNOWN_ERROR;
    
    const message = error.message?.toLowerCase() || '';
    
    // SQLite specific error mapping
    if (message.includes('unique constraint') || message.includes('unique')) {
      return DB_ERROR_CODES.EMAIL_ALREADY_EXISTS;
    }
    
    if (message.includes('foreign key') || message.includes('constraint')) {
      return DB_ERROR_CODES.DB_CONSTRAINT_VIOLATION;
    }
    
    if (message.includes('invalid_code')) {
      return DB_ERROR_CODES.INVALID_CODE;
    }
    
    if (message.includes('code_already_used')) {
      return DB_ERROR_CODES.CODE_ALREADY_USED;
    }
    
    if (message.includes('account_suspended')) {
      return DB_ERROR_CODES.USER_SUSPENDED;
    }
    
    if (message.includes('no such table') || message.includes('database')) {
      return DB_ERROR_CODES.DB_CONNECTION_FAILED;
    }
    
    return DB_ERROR_CODES.DB_QUERY_FAILED;
  }
  
  static mapGeneralError(error: unknown): DatabaseErrorCode {
    if (!error) return DB_ERROR_CODES.UNKNOWN_ERROR;
    
    if (typeof error === 'string') {
      const msg = error.toLowerCase();
      
      if (msg.includes('invalid_code')) return DB_ERROR_CODES.INVALID_CODE;
      if (msg.includes('code_already_used')) return DB_ERROR_CODES.CODE_ALREADY_USED;
      if (msg.includes('account_suspended')) return DB_ERROR_CODES.USER_SUSPENDED;
      if (msg.includes('user_not_found')) return DB_ERROR_CODES.USER_NOT_FOUND;
      if (msg.includes('profile_not_found')) return DB_ERROR_CODES.PROFILE_NOT_FOUND;
      if (msg.includes('invalid_token')) return DB_ERROR_CODES.INVALID_TOKEN;
      if (msg.includes('unauthorized')) return DB_ERROR_CODES.UNAUTHORIZED;
      
      return DB_ERROR_CODES.SERVER_ERROR;
    }
    
    if (error instanceof Error) {
      return ErrorMapper.mapGeneralError(error.message);
    }
    
    return DB_ERROR_CODES.UNKNOWN_ERROR;
  }
}

/**
 * User-friendly error messages for each error code
 */
export const ERROR_MESSAGES: Record<DatabaseErrorCode, string> = {
  [DB_ERROR_CODES.INVALID_CODE]: 'The access code you entered is invalid.',
  [DB_ERROR_CODES.CODE_ALREADY_USED]: 'This access code has already been used.',
  [DB_ERROR_CODES.CODE_EXPIRED]: 'This access code has expired.',
  [DB_ERROR_CODES.CODE_REVOKED]: 'This access code has been revoked.',
  
  [DB_ERROR_CODES.USER_NOT_FOUND]: 'User account not found.',
  [DB_ERROR_CODES.USER_SUSPENDED]: 'Your account has been suspended.',
  [DB_ERROR_CODES.USER_INACTIVE]: 'Your account is inactive.',
  [DB_ERROR_CODES.EMAIL_ALREADY_EXISTS]: 'An account with this email already exists.',
  
  [DB_ERROR_CODES.PROFILE_NOT_FOUND]: 'Profile not found.',
  [DB_ERROR_CODES.PROFILE_INCOMPLETE]: 'Profile is incomplete.',
  [DB_ERROR_CODES.INVALID_PROFILE_DATA]: 'Invalid profile data provided.',
  
  [DB_ERROR_CODES.INVALID_TOKEN]: 'Invalid or expired authentication token.',
  [DB_ERROR_CODES.TOKEN_EXPIRED]: 'Authentication token has expired.',
  [DB_ERROR_CODES.UNAUTHORIZED]: 'You are not authorized to perform this action.',
  
  [DB_ERROR_CODES.DB_CONNECTION_FAILED]: 'Failed to connect to the database.',
  [DB_ERROR_CODES.DB_QUERY_FAILED]: 'Database query failed.',
  [DB_ERROR_CODES.DB_CONSTRAINT_VIOLATION]: 'Database constraint violation.',
  
  [DB_ERROR_CODES.SERVER_ERROR]: 'An internal server error occurred.',
  [DB_ERROR_CODES.UNKNOWN_ERROR]: 'An unknown error occurred.',
  [DB_ERROR_CODES.VALIDATION_ERROR]: 'Validation error.',
  [DB_ERROR_CODES.MISSING_REQUIRED_FIELD]: 'Required field is missing.',
};

/**
 * Creates a standardized error response
 */
export function createErrorResponse(code: DatabaseErrorCode, details?: string): { message: string; code: DatabaseErrorCode; details?: string } {
  return {
    message: ERROR_MESSAGES[code] || ERROR_MESSAGES[DB_ERROR_CODES.UNKNOWN_ERROR],
    code,
    ...(details && { details }),
  };
}

/**
 * Determines if an error is retryable
 */
export function isRetryableError(code: DatabaseErrorCode): boolean {
  const retryableErrors: DatabaseErrorCode[] = [
    DB_ERROR_CODES.DB_CONNECTION_FAILED,
    DB_ERROR_CODES.DB_QUERY_FAILED,
    DB_ERROR_CODES.SERVER_ERROR,
  ];
  
  return retryableErrors.includes(code);
}

/**
 * Determines if an error should be logged as critical
 */
export function isCriticalError(code: DatabaseErrorCode): boolean {
  const criticalErrors: DatabaseErrorCode[] = [
    DB_ERROR_CODES.DB_CONNECTION_FAILED,
    DB_ERROR_CODES.DB_CONSTRAINT_VIOLATION,
    DB_ERROR_CODES.UNAUTHORIZED,
  ];
  
  return criticalErrors.includes(code);
}