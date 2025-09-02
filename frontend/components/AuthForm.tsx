'use client';

import { useState } from 'react';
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

export function AuthForm() {
    const [code, setCode] = useState('');
    const [isLoading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const router = useRouter();

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (isLoading) return;
        setLoading(true);
        setError('');

        const normalized = code.trim().toLowerCase();
        if (!normalized) {
            setError(getErrorMessage('invalid_code'));
            setLoading(false);
            return;
        }

        try {
            logger.userAction('access_code_verification_started');
            const res = await verifyAccess(normalized);
            // Debug trace (helpful in prod logs without leaking full code)
            console.info('[AuthForm] verifyAccess.res', { ok: res.ok, next: res.next, traceId: res.traceId });

            if (!res.ok) {
                // Map well-known errors to friendly messages
                const errMsg = getErrorMessage(res.errorCode ?? 'server_error');
                setError(errMsg);
                logger.warn('access.verify.failed', { meta: { code: res.errorCode, traceId: res.traceId } });
                return;
            }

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
                    });
                } catch (err) {
                    console.warn('[AuthForm] /api/auth/session failed', err);
                }
            } else {
                console.warn('[AuthForm] missing authToken in response');
            }

            // Single, deterministic navigation based on server’s `next`
            const next = res.next ?? 'dashboard';
            logger.info('access.verify.success', { meta: { next, userId: res.userId, traceId: res.traceId } });
            router.replace(ROUTE_MAP[next]);
        } catch (err) {
            console.error('[AuthForm] submit.error', err);
            logger.error('access.verify.network_error', {}, err instanceof Error ? err : new Error(String(err)));
            setError(getErrorMessage('network_error'));
        } finally {
            setLoading(false);
        }
    }

    return (
        <section className="max-w-md mx-auto">
            <IslamicCard variant="elevated" pattern="subtle" className="hover-glow">
                <div className="text-center mb-6">
                    <div className="bg-emerald-100 p-4 rounded-full w-20 h-20 mx-auto mb-4 flex items-center justify-center islamic-card-glow">
                        <Key className="h-10 w-10 text-emerald-600" />
                    </div>
                    <h2 className="text-2xl font-heading text-gray-900 mb-2">Welcome to Nawaah</h2>
                    <p className="text-emerald-600 font-arabic text-lg mb-3">أهلاً وسهلاً</p>
                    <p className="text-gray-600 leading-relaxed">
                        Enter your access key to begin your journey. We’ll guide you through a respectful, Shariah-compliant process.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                    <div>
                        <label htmlFor="auth-access-key" className="block text-sm font-medium text-gray-700 mb-2">
                            Access Key
                        </label>
                        <input
                            id="auth-access-key"
                            type="text"
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            className="input-field focus-islamic"
                            placeholder="Enter your access key"
                            required
                            autoComplete="off"
                            aria-describedby={error ? 'access-error' : undefined}
                            spellCheck={false}
                            inputMode="text"
                        />
                    </div>

                    {error && (
                        <div
                            id="access-error"
                            role="alert"
                            className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm"
                        >
                            <div className="flex items-center gap-2">
                                <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                          d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                {error}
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
                        disabled={isLoading}
                        leftIcon={<Key className="h-5 w-5" />}
                    >
                        Begin Your Journey
                    </IslamicButton>
                </form>

                <div className="mt-6 pt-6 border-t border-emerald-100">
                    <p className="text-xs text-gray-500 text-center leading-relaxed">
                        By continuing, you agree to our community guidelines and privacy policy.
                    </p>
                </div>
            </IslamicCard>
        </section>
    );
}