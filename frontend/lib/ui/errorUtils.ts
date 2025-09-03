import { ApiRequestError } from '@/lib/net/apiFetch.client';
import { getErrorMessage } from '@/lib/ui/errorMap';

export function toUserMessage(err: unknown, fallback: string): string {
    if (err instanceof ApiRequestError) {
        return getErrorMessage((err as any).errorCode, fallback);
    }
    return fallback;
}
