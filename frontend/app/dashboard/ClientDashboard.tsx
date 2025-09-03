'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetchClient, isNotEligible } from '@/lib/net/apiFetch.client';
import { SuspendedScreen } from '@/components/SuspendedScreen';
import { logger } from '@/lib/logging';
import { IslamicBackground } from '@/components/ui/IslamicPatterns';

type MatchCard = {
    id: string;
    firstName?: string;
    lastName?: string;
    age?: number;
    city?: string;
    gender?: string;
    compatibilityScorePct?: number;
    matchRound?: number;
};

type DashboardState =
    | { loading: true }
    | {
    loading: false;
    // happy path
    items?: MatchCard[];
    lastRunAt?: string | null;
    traceId?: string;
    // branches
    notEligible?: { next: string; message?: string };
    errorCode?: 'account_suspended';
};

const NEXT_TO_ROUTE: Record<string, string> = {
    contact: '/onboarding/contact',
    collect_contact: '/onboarding/contact',
    phase1: '/onboarding/phase1',
    phase2: '/onboarding/phase2',
    dashboard: '/dashboard',
};

const NEXT_TO_CTA: Record<string, string> = {
    contact: 'Complete Contact Info',
    collect_contact: 'Complete Contact Info',
    phase1: 'Complete Basic Profile',
    phase2: 'Complete Preferences',
    dashboard: 'Go to Dashboard',
};

function routeFor(next: string): string {
    return NEXT_TO_ROUTE[next] ?? '/onboarding/contact';
}

function ctaFor(next: string): string {
    return NEXT_TO_CTA[next] ?? 'Continue Setup';
}

/** CTA for NOT_ELIGIBLE */
function CTAPanel({ next, message }: { next: string; message?: string }) {
    const router = useRouter();
    return (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6" role="region" aria-label="Onboarding required">
            <h3 className="text-lg font-semibold text-blue-900 mb-2">Complete Your Profile</h3>
            {message ? <p className="text-blue-700 mb-4">{message}</p> : null}
            <button
                onClick={() => router.push(routeFor(next))}
                className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition-colors"
            >
                {ctaFor(next)}
            </button>
        </div>
    );
}

/** Empty-state for eligible users with no matches */
function EmptyState({ lastRunAt, traceId }: { lastRunAt?: string | null; traceId?: string }) {
    const router = useRouter();
    return (
        <div className="text-center py-12" data-testid="empty-state">
            <div className="mb-8">
                <div className="w-16 h-16 bg-gray-200 rounded-full mx-auto mb-4 flex items-center justify-center">
                    <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                    </svg>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No matches yet</h3>
                <p className="text-gray-500 mb-6">
                    We&apos;ll notify you when new matches are available based on your preferences.
                </p>
            </div>

            {lastRunAt && (
                <div className="text-sm text-gray-600 mb-6">
                    Last updated: {new Date(lastRunAt).toLocaleString()}
                </div>
            )}

            <div className="space-x-4">
                <button
                    onClick={() => router.push('/onboarding/phase2')}
                    className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition-colors"
                >
                    Improve Profile
                </button>
                <button
                    onClick={() => window.location.reload()}
                    className="bg-gray-200 text-gray-800 px-4 py-2 rounded hover:bg-gray-300 transition-colors"
                >
                    Refresh Matches
                </button>
            </div>

            {traceId && (
                <div className="text-xs text-gray-400 mt-6">
                    Trace: {traceId}
                </div>
            )}
        </div>
    );
}

export default function ClientDashboard() {
    const [state, setState] = useState<DashboardState>({ loading: true });

    useEffect(() => {
        let cancelled = false;

        (async () => {
            try {
                const res = await apiFetchClient('/api/matches/me', { method: 'GET' });
                const traceId = res.headers.get('x-trace-id') ?? undefined;

                // Try to parse JSON safely
                let data: any = null;
                try {
                    data = await res.json();
                } catch {
                    // Non-JSON or empty body -> degrade gracefully
                    if (!cancelled) {
                        setState({ loading: false, items: [], lastRunAt: null, traceId });
                    }
                    return;
                }

                // 403 -> account suspended (server returns a structured error)
                if (res.status === 403 || data?.errorCode === 'account_suspended') {
                    if (!cancelled) setState({ loading: false, errorCode: 'account_suspended', items: [], lastRunAt: null, traceId: data?.traceId ?? traceId });
                    return;
                }

                // Handle NOT_ELIGIBLE (server returns 200 with { code:'NOT_ELIGIBLE', ok:false, next })
                // Also recover if server sent 401 with NOT_ELIGIBLE payload (older behavior)
                if (isNotEligible(data)) {
                    logger.userAction('dashboard.not_eligible', { next: data.next, traceId: data.traceId ?? traceId });
                    if (!cancelled) {
                        setState({
                            loading: false,
                            notEligible: { next: data.next, message: data.message },
                            items: [],
                            lastRunAt: null,
                            traceId: data.traceId ?? traceId,
                        });
                    }
                    return;
                }

                // Happy path: { ok:true, matches:[], lastRunAt }
                if (data?.ok === true) {
                    const matches: MatchCard[] = Array.isArray(data.matches) ? data.matches : [];
                    if (matches.length === 0) {
                        logger.userAction('dashboard.empty', { traceId: data.traceId ?? traceId, lastRunAt: data.lastRunAt ?? null });
                    }
                    if (!cancelled) {
                        setState({
                            loading: false,
                            items: matches,
                            lastRunAt: data.lastRunAt ?? null,
                            traceId: data.traceId ?? traceId,
                        });
                    }
                    return;
                }

                // Anything else -> graceful empty
                if (!cancelled) setState({ loading: false, items: [], lastRunAt: null, traceId: data?.traceId ?? traceId });
            } catch (e: any) {
                // Network errors -> graceful empty, no toasts
                console.warn('[Dashboard] fetch error', e);
                if (!cancelled) setState({ loading: false, items: [], lastRunAt: null });
            }
        })();

        return () => {
            cancelled = true;
        };
    }, []);

    // Shell
    return (
        <IslamicBackground pattern="arabesque" className="min-h-screen">
            <div className="max-w-4xl mx-auto p-6">
            {/* Loading */}
            {state.loading && (
                <div className="flex items-center justify-center py-12" role="status" aria-live="polite">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
                    <span className="ml-3 text-gray-600">Loading your matches…</span>
                </div>
            )}

            {/* Suspended */}
            {!state.loading && state.errorCode === 'account_suspended' && (
                <SuspendedScreen traceId={('traceId' in state && state.traceId) || undefined} />
            )}

            {/* NOT_ELIGIBLE → CTA + empty grid shell */}
            {!state.loading && !('errorCode' in state && state.errorCode === 'account_suspended') && state.notEligible && (
                <>
                    <CTAPanel next={state.notEligible.next} message={state.notEligible.message} />
                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center text-gray-500">
                        <p>Your matches will appear here once your profile is complete.</p>
                    </div>
                </>
            )}

            {/* Eligible but empty */}
            {!state.loading &&
                !state.notEligible &&
                !('errorCode' in state && state.errorCode === 'account_suspended') &&
                (!state.items || state.items.length === 0) && (
                    <EmptyState
                        lastRunAt={('lastRunAt' in state && state.lastRunAt) || undefined}
                        traceId={('traceId' in state && state.traceId) || undefined}
                    />
                )}

            {/* Matches */}
            {!state.loading &&
                !state.notEligible &&
                !('errorCode' in state && state.errorCode === 'account_suspended') &&
                state.items &&
                state.items.length > 0 && (
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-6">Your Matches ({state.items.length})</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {state.items.map((m) => (
                                <div
                                    key={m.id}
                                    className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow"
                                >
                                    <div className="flex justify-between items-start mb-4">
                                        <div>
                                            <h3 className="text-lg font-semibold text-gray-900">
                                                {(m.firstName || '') + (m.lastName ? ` ${m.lastName}` : '')}
                                            </h3>
                                            <p className="text-sm text-gray-500">
                                                {m.age ? `${m.age} years old` : null}
                                                {m.age && m.city ? ' • ' : null}
                                                {m.city || null}
                                            </p>
                                        </div>
                                        {typeof m.compatibilityScorePct === 'number' && (
                                            <div className="bg-blue-100 text-blue-800 text-sm font-medium px-2 py-1 rounded">
                                                {Math.round(m.compatibilityScorePct)}%
                                            </div>
                                        )}
                                    </div>

                                    <div className="text-sm text-gray-600">
                                        {m.gender ? <span className="capitalize">{m.gender.toLowerCase()}</span> : null}
                                        {typeof m.matchRound === 'number' && (
                                            <span className="text-gray-400 ml-2">Round {m.matchRound}</span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>

                        {('lastRunAt' in state && state.lastRunAt) && (
                            <div className="text-sm text-gray-500 text-center mt-8">
                                Last updated: {new Date(state.lastRunAt as string).toLocaleString()}
                            </div>
                        )}

                        {('traceId' in state && state.traceId) && (
                            <div className="text-xs text-gray-400 text-center mt-2">
                                Trace: {String(state.traceId)}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </IslamicBackground>
    );
}