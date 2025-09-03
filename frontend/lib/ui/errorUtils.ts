/**
 * Unified error handling utilities for UI components.
 * Provides consistent, user-friendly error messages across the application.
 */

import { ApiRequestError } from '@/lib/net/apiFetch.client';
import { getErrorMessage } from './errorMap';

/**
 * Convert any error to a user-friendly message.
 * 
 * @param err - The error object (typically ApiRequestError)
 * @param fallback - Fallback message if error cannot be mapped
 * @returns User-friendly error message
 */
export function toUserMessage(err: unknown, fallback: string): string {
    // If it's an ApiRequestError, extract the errorCode and map it
    if (err instanceof ApiRequestError && err.errorCode) {
        return getErrorMessage(err.errorCode, fallback);
    }
    
    // Otherwise, return the fallback message
    return fallback;
}