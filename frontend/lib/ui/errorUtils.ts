import { ApiRequestError } from '@/lib/net/apiFetch.client';
import { getErrorMessage, mapStatusToCode } from '@/lib/ui/errorMap';

export function toUserMessage(err: unknown, fallback: string): string {
    if (err instanceof ApiRequestError) {
        // Map HTTP status codes to canonical error codes so we can show
        // meaningful user-facing messages (e.g. 409 → "email already exists").
        const code = (err as any)?.errorCode ?? mapStatusToCode(err.statusCode);
        return getErrorMessage(code, fallback);
    }
    return getErrorMessage((err as any)?.errorCode, fallback);
}
