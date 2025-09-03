'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Key } from 'lucide-react';

import { verifyAccess, getProfileStatus } from '@/lib/client/api';
import { toUserMessage } from '@/lib/ui/errorUtils';
import { getErrorMessage, normalizeErrorCode } from '@/lib/ui/errorMap';

import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { Footer } from '@/components/layout/Footer';
import { IslamicBackground } from '@/components/ui/IslamicPatterns';
import { IslamicCard } from '@/components/ui/IslamicCard';
import { IslamicButton } from '@/components/ui/IslamicButton';
import { InViewAnimation } from '@/components/ui/IslamicAnimations';

type NextRoute = 'collect_contact' | 'phase1' | 'phase2' | 'dashboard';
const ROUTE_MAP: Record<NextRoute, string> = {
    collect_contact: '/onboarding/contact',
    phase1: '/onboarding/phase1',
    phase2: '/onboarding/phase2',
    dashboard: '/dashboard',
};

export default function LoginPage() {
    const [code, setCode] = useState('');
    const [error, setError] = useState<string>('');
    const [isLoading, setIsLoading] = useState(false);
    const router = useRouter();

    async function bridgeSession(token: string) {
        try {
            await fetch('/api/auth/session', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ token }),
            });
        } catch {
            // Session bridge failure shouldn't block UX; server routes may re-check later.
        }
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setIsLoading(true);
        setError('');

        const normalizedCode = code.trim().toLowerCase();
        if (!normalizedCode) {
            setError(getErrorMessage('required_field'));
            setIsLoading(false);
            return;
        }

        try {
            // 1) Verify access code
            const res = await verifyAccess(normalizedCode);

            if (!res?.ok) {
                // Show mapped, user-friendly message
                const msg = getErrorMessage(normalizeErrorCode(res?.errorCode));
                setError(msg);
                setIsLoading(false);
                return;
            }

            // 2) Persist token locally (best-effort) & bridge to SSR (cookie)
            if (res.authToken) {
                try {
                    localStorage.setItem('auth_token', res.authToken);
                } catch {}
                await bridgeSession(res.authToken);
            }

            // 3) Prefer server’s understanding of progress (status endpoint)
            //    If it fails, fall back to verifyAccess.next.
            let nextRoute: NextRoute | null = null;

            try {
                const st = await getProfileStatus(); // should return { ok, next }
                if (st?.ok && st?.next) nextRoute = (st.next as NextRoute) ?? null;
            } catch {
                // ignore; we'll use res.next below
            }

            if (!nextRoute && res.next) {
                nextRoute = res.next as NextRoute;
            }

            router.push(nextRoute ? ROUTE_MAP[nextRoute] : ROUTE_MAP.dashboard);
        } catch (err) {
            setError(toUserMessage(err, getErrorMessage('server_error')));
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <IslamicBackground pattern="arabesque" className="min-h-screen">
            <div className="min-h-screen flex flex-col">
                <Header />
                <main className="flex-1 container mx-auto px-4 py-8">
                    <InViewAnimation animation="fadeIn">
                        <Hero />
                    </InViewAnimation>

                    <InViewAnimation animation="slideUp" delay={300}>
                        <section className="max-w-md mx-auto">
                            <IslamicCard variant="elevated" pattern="subtle" className="hover-glow">
                                <div className="text-center mb-6">
                                    <div className="bg-emerald-100 p-4 rounded-full w-20 h-20 mx-auto mb-4 flex items-center justify-center islamic-card-glow">
                                        <Key className="h-10 w-10 text-emerald-600" />
                                    </div>
                                    <h2 className="text-2xl font-bold text-gray-900 mb-2">Welcome to Nawaah</h2>
                                    <p className="text-emerald-600 font-arabic text-lg mb-3">أهلاً وسهلاً</p>
                                    <p className="text-gray-600 leading-relaxed">
                                        Enter your access key to begin your journey.
                                        We&apos;ll guide you through a respectful, Shariah-compliant process.
                                    </p>
                                </div>

                                <form onSubmit={handleSubmit} className="space-y-6">
                                    <div>
                                        <label htmlFor="access-code" className="block text-sm font-medium text-gray-700 mb-2">
                                            Access Key
                                        </label>
                                        <input
                                            id="access-code"
                                            type="text"
                                            inputMode="text"
                                            autoCapitalize="none"
                                            autoCorrect="off"
                                            spellCheck={false}
                                            value={code}
                                            onChange={(e) => setCode(e.target.value)}
                                            className="input-field focus-islamic"
                                            placeholder="Enter your access key"
                                            required
                                            aria-describedby={error ? 'access-error' : undefined}
                                            disabled={isLoading}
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
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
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
                                        leftIcon={<Key className="h-5 w-5" />}
                                    >
                                        Begin Your Journey
                                    </IslamicButton>
                                </form>

                                <div className="mt-6 pt-6 border-t border-emerald-100">
                                    <p className="text-xs text-gray-500 text-center leading-relaxed">
                                        By continuing, you agree to our community guidelines and privacy policy.
                                        Your information is kept secure and private according to Islamic principles.
                                    </p>
                                </div>
                            </IslamicCard>
                        </section>
                    </InViewAnimation>
                </main>
                <Footer />
            </div>
        </IslamicBackground>
    );
}