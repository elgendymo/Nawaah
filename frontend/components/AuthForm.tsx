'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Key } from 'lucide-react';
import type { VerifyAccessNext } from '@/contracts/access';
import { getErrorMessage } from '@/lib/ui/errorMap';
import { logger } from '@/lib/logging';
import { verifyAccess } from '@/lib/client/api';
import { IslamicCard } from '@/components/ui/IslamicCard';
import { IslamicButton } from '@/components/ui/IslamicButton';

type RouteMap = Record<VerifyAccessNext, string>;

const ROUTE_MAP: RouteMap = {
    collect_contact: '/onboarding/contact',
    phase1: '/onboarding/phase1',
    phase2: '/onboarding/phase2',
    dashboard: '/dashboard',
};

/**
 * Authentication form component for user access code verification
 * Handles secure login with proper accessibility, error handling, and UX
 */
export function AuthForm() {
    const [code, setCode] = useState('');
    const [isLoading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const router = useRouter();
    const abortControllerRef = useRef<AbortController | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    /**
     * Handles form submission with proper error handling and abort support
     * Includes accessibility announcements and loading state management
     */
    const handleSubmit = useCallback(async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (isLoading) return;
        
        // Setup abort controller for this request
        const controller = new AbortController();
        abortControllerRef.current = controller;
        
        setLoading(true);
        setError('');
        setSuccess(false);

        const normalized = code.trim().toLowerCase();
        if (!normalized) {
            setError(getErrorMessage('invalid_code'));
            setLoading(false);
            return;
        }

        try {
            logger.userAction('access_code_verification_started');
            const res = await verifyAccess(normalized);
            
            // Check if request was aborted
            if (controller.signal.aborted) return;
            
            // Debug trace (helpful in prod logs without leaking full code)
            console.info('[AuthForm] verifyAccess.res', { ok: res.ok, next: res.next, traceId: res.traceId });

            if (!res.ok) {
                // Map well-known errors to friendly messages
                const errMsg = getErrorMessage(res.errorCode ?? 'server_error');
                setError(errMsg);
                logger.warn('access.verify.failed', { meta: { code: res.errorCode, traceId: res.traceId } });
                return;
            }

            // Show success state briefly before navigation
            setSuccess(true);

            // Persist token (client) + set HttpOnly cookie (server)
            if (res.authToken) {
                try {
                    localStorage.setItem('auth_token', res.authToken);
                } catch (err) {
                    console.warn('[AuthForm] localStorage failed', err);
                }
                try {
                    await fetch('/api/auth/session', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'include',
                        body: JSON.stringify({ token: res.authToken }),
                        signal: controller.signal
                    });
                } catch (err) {
                    if (err instanceof Error && err.name === 'AbortError') return;
                    console.warn('[AuthForm] /api/auth/session failed', err);
                }
            } else {
                console.warn('[AuthForm] missing authToken in response');
            }

            // Brief delay to show success state
            await new Promise(resolve => setTimeout(resolve, 500));
            
            if (controller.signal.aborted) return;

            // Single, deterministic navigation based on server's `next`
            const next = res.next ?? 'dashboard';
            logger.info('access.verify.success', { meta: { next, userId: res.userId, traceId: res.traceId } });
            router.replace(ROUTE_MAP[next]);
        } catch (err) {
            // Only handle non-abort errors
            if (err instanceof Error && err.name === 'AbortError') return;
            
            console.error('[AuthForm] submit.error', err);
            logger.error('access.verify.network_error', {}, err instanceof Error ? err : new Error(String(err)));
            setError(getErrorMessage('network_error'));
        } finally {
            if (!controller.signal.aborted) {
                setLoading(false);
            }
        }
    }, [code, isLoading, router]);

    /**
     * Global keyboard shortcuts for enhanced UX
     * Escape: Clear form and focus input
     * Enter: Submit form (when input is focused)
     */
    const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            setCode('');
            setError('');
            setSuccess(false);
            inputRef.current?.focus();
        }
    }, []);

    /**
     * Clear error when user starts typing again
     */
    const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        setCode(e.target.value);
        if (error) {
            setError('');
        }
        if (success) {
            setSuccess(false);
        }
    }, [error, success]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (abortControllerRef.current) {
                abortControllerRef.current.abort();
            }
        };
    }, []);

    return (
        <section className="max-w-md mx-auto" onKeyDown={handleKeyDown}>
            <IslamicCard variant="elevated" className="hover-glow" aria-labelledby="auth-heading">
                <div className="text-center mb-6">
                    <div className="bg-emerald-100 p-4 rounded-full w-20 h-20 mx-auto mb-4 flex items-center justify-center islamic-card-glow">
                        <Key className="h-10 w-10 text-emerald-600" />
                    </div>
                    <h2 id="auth-heading" className="text-2xl font-heading text-gray-900 mb-2" role="heading" aria-level={1}>Welcome to Nawaah</h2>
                    <p className="text-emerald-600 font-arabic text-lg mb-3">أهلاً وسهلاً</p>
                    <p className="text-gray-600 leading-relaxed">
                        Enter your access key to begin your journey. We’ll guide you through a respectful, Shariah-compliant process.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6" noValidate role="form" aria-labelledby="auth-heading">
                    <div>
                        <label htmlFor="auth-access-key" className="block text-sm font-medium text-gray-700 mb-2">
                            Access Key
                        </label>
                        <input
                            ref={inputRef}
                            id="auth-access-key"
                            type="text"
                            value={code}
                            onChange={handleInputChange}
                            className="input-field focus-islamic"
                            placeholder="Enter your access key"
                            required
                            autoComplete="off"
                            aria-describedby={error ? 'access-error' : success ? 'access-success' : 'access-help'}
                            aria-invalid={error ? 'true' : 'false'}
                            spellCheck={false}
                            inputMode="text"
                            disabled={isLoading}
                        />
                        <div id="access-help" className="sr-only">
                            Enter the access key you received to begin your journey
                        </div>
                    </div>

                    {error && (
                        <div
                            id="access-error"
                            role="alert"
                            aria-live="assertive"
                            className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm"
                        >
                            <div className="flex items-center gap-2">
                                <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                          d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <span>⚠️ {error}</span>
                            </div>
                        </div>
                    )}

                    {success && (
                        <div
                            id="access-success"
                            role="status"
                            aria-live="polite"
                            className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-xl text-sm"
                        >
                            <div className="flex items-center gap-2">
                                <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                                <span>✅ Access verified! Redirecting...</span>
                            </div>
                        </div>
                    )}

                    <IslamicButton
                        type="submit"
                        variant="primary"
                        size="lg"
                        fullWidth
                        isLoading={isLoading}
                        loadingText="Verifying your access..."
                        disabled={isLoading || !code.trim()}
                        leftIcon={<Key className="h-5 w-5" />}
                        aria-describedby="submit-help"
                    >
                        {success ? 'Access Verified!' : 'Begin Your Journey'}
                    </IslamicButton>
                    <div id="submit-help" className="sr-only">
                        {isLoading ? 'Please wait while we verify your access' : 'Submit form to verify your access key'}
                    </div>
                </form>

                <div className="mt-6 pt-6 border-t border-emerald-100">
                    <p className="text-xs text-gray-500 text-center leading-relaxed">
                        By continuing, you agree to our community guidelines and privacy policy.
                    </p>
                    <p className="text-xs text-gray-400 text-center mt-2">
                        Press Escape to clear the form • Enter to submit
                    </p>
                </div>
            </IslamicCard>
            
            {/* Screen reader announcements */}
            <div aria-live="polite" aria-atomic="true" className="sr-only">
                {isLoading && 'Verifying access code, please wait'}
                {success && 'Access verified successfully, redirecting to your dashboard'}
            </div>
        </section>
    );
}