import { ErrorMessages, ErrorCode, ErrorFactory } from '@/lib/errors';

// Legacy error copy - use centralized ErrorMessages instead
// @deprecated - Use ErrorMessages from @/lib/errors
export const AccessErrorCopy: Record<string, string> = {
  invalid_code: ErrorMessages[ErrorCode.INVALID_CODE],
  code_used: ErrorMessages[ErrorCode.CODE_USED],
  code_already_used: ErrorMessages[ErrorCode.CODE_ALREADY_USED],
  account_suspended: ErrorMessages[ErrorCode.ACCOUNT_SUSPENDED],
  suspended: ErrorMessages[ErrorCode.ACCOUNT_SUSPENDED],
  rate_limited: ErrorMessages[ErrorCode.RATE_LIMITED],
  server_error: ErrorMessages[ErrorCode.SERVER_ERROR],
  network_error: ErrorMessages[ErrorCode.NETWORK_ERROR],
  unauthorized: ErrorMessages[ErrorCode.UNAUTHORIZED],
  validation_error: ErrorMessages[ErrorCode.VALIDATION_ERROR],
  invalid_input: ErrorMessages[ErrorCode.INVALID_INPUT],
};

// Helper function to get error message by code
export function getErrorMessage(errorCode: string): string {
  return ErrorFactory.getMessage(ErrorFactory.mapLegacyErrorCode(errorCode));
}
