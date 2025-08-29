/**
 * Common API response patterns for consistent error handling
 */

export interface ApiSuccessResponse<T = unknown> {
  ok: true;
  data: T;
  traceId?: string;
}

export interface ApiErrorResponse {
  ok: false;
  errorCode: string;
  message?: string;
  traceId?: string;
  next?: string;
}

export type ApiResponse<T = unknown> = ApiSuccessResponse<T> | ApiErrorResponse;

export type ApiResult<T, E = string> = 
  { success: true; data: T } |
  { success: false; error: E };

export type Result<T, E = Error> = 
  { ok: true; data: T } |
  { ok: false; errorCode: string; message?: string; next?: string };