'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetchClient, isNotEligible } from '@/lib/net/apiFetch.client';
import { SuspendedScreen } from '@/components/SuspendedScreen';
import { logger } from '@/lib/logging';
import { IslamicBackground } from '@/components/ui/IslamicPatterns';
import { DashboardHeader } from '@/components/DashboardHeader';
import { Heart, Users, Activity } from 'lucide-react';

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
function EmptyState({
    lastRunAt, onRefresh, refreshing}: {
    lastRunAt?: string | null; 
    traceId?: string;
    onRefresh: () => void;
    refreshing: boolean;
}) {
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
                    className="bg-emerald-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-emerald-700 transition-all duration-200 shadow-soft hover:shadow-md"
                >
                    Enhance Your Profile
                </button>
                <button
                    onClick={onRefresh}
                    disabled={refreshing}
                    className="bg-white/90 backdrop-blur-sm text-emerald-700 px-6 py-3 rounded-xl font-medium border border-emerald-200 hover:bg-emerald-50 transition-all duration-200 shadow-soft hover:shadow-md disabled:opacity-50 flex items-center gap-2"
                >
                    {refreshing && (
                        <svg className="animate-spin h-4 w-4 text-emerald-700" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                    )}
                    {refreshing ? 'Searching...' : 'Find New Matches'}
                </button>
            </div>

        </div>
    );
}

export default function ClientDashboard() {
    const [state, setState] = useState<DashboardState>({ loading: true });
    const [refreshing, setRefreshing] = useState(false);

    const fetchMatches = async (abortSignal?: AbortSignal) => {
        try {
            const res = await apiFetchClient('/api/matches/me', {
                method: 'GET',
                signal: abortSignal
            });
            const traceId = res.headers.get('x-trace-id') ?? undefined;

            // Try to parse JSON safely
            let data: any = null;
            try {
                data = await res.json();
            } catch {
                // Non-JSON or empty body -> degrade gracefully
                if (!abortSignal?.aborted) {
                    setState({ loading: false, items: [], lastRunAt: null, traceId });
                }
                return;
            }

            // 403 -> account suspended (server returns a structured error)
            if (res.status === 403 || data?.errorCode === 'account_suspended') {
                if (!abortSignal?.aborted) setState({ loading: false, errorCode: 'account_suspended', items: [], lastRunAt: null, traceId: data?.traceId ?? traceId });
                return;
            }

            // Handle NOT_ELIGIBLE (server returns 200 with { code:'NOT_ELIGIBLE', ok:false, next })
            // Also recover if server sent 401 with NOT_ELIGIBLE payload (older behavior)
            if (isNotEligible(data)) {
                logger.userAction('dashboard.not_eligible', { next: data.next, traceId: data.traceId ?? traceId });
                if (!abortSignal?.aborted) {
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
                if (!abortSignal?.aborted) {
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
            if (!abortSignal?.aborted) setState({ loading: false, items: [], lastRunAt: null, traceId: data?.traceId ?? traceId });
        } catch (e: any) {
            // Only handle non-abort errors
            if (e?.name !== 'AbortError') {
                console.warn('[Dashboard] Failed to fetch matches:', e?.message || e);
                if (!abortSignal?.aborted) setState({ loading: false, items: [], lastRunAt: null });
            }
        }
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        const abortController = new AbortController();
        await fetchMatches(abortController.signal);
        setRefreshing(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'r' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            handleRefresh();
        } else if (e.key === 'Escape') {
            // Clear any error states or reset focus
            (e.currentTarget as HTMLElement).blur();
        }
    };

    useEffect(() => {
        const abortController = new AbortController();
        fetchMatches(abortController.signal);

        return () => abortController.abort();
    }, []);

    // Shell
    return (
        <IslamicBackground pattern="arabesque" className="min-h-screen">
            <div className="min-h-screen flex flex-col" onKeyDown={handleKeyDown} tabIndex={-1}>
                <DashboardHeader />
                <div className="flex-1 max-w-6xl mx-auto px-4 py-8">
                    {/* Dashboard Cards Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
                        {/* Active Section */}
                        <div className="bg-white/90 backdrop-blur-sm rounded-xl p-6 border border-emerald-100 shadow-soft" role="region" aria-labelledby="status-heading">
                            <div className="flex items-center space-x-3 mb-4">
                                <div className="bg-emerald-100 p-2 rounded-lg">
                                    <Activity className="h-5 w-5 text-emerald-600" />
                                </div>
                                <h3 id="status-heading" className="font-semibold text-gray-900" role="heading" aria-level={3}>Active</h3>
                            </div>
                            <div className="space-y-2">
                                <p className="text-sm text-gray-600">Profile complete</p>
                                <p className="text-sm text-gray-600">Matching enabled</p>
                                <p className="text-sm text-emerald-600 font-medium">✓ All systems ready</p>
                            </div>
                        </div>

                        {/* Interests Section */}
                        <div className="bg-white/90 backdrop-blur-sm rounded-xl p-6 border border-emerald-100 shadow-soft" role="region" aria-labelledby="interests-heading">
                            <div className="flex items-center space-x-3 mb-4">
                                <div className="bg-emerald-100 p-2 rounded-lg">
                                    <Heart className="h-5 w-5 text-emerald-600" />
                                </div>
                                <h3 id="interests-heading" className="font-semibold text-gray-900" role="heading" aria-level={3}>Interests</h3>
                            </div>
                            <div className="space-y-2">
                                <p className="text-sm text-gray-600">Deen-focused matches</p>
                                <p className="text-sm text-gray-600">Family-oriented</p>
                                <p className="text-sm text-gray-600">Halal lifestyle</p>
                            </div>
                        </div>

                        {/* Community Section */}
                        <div className="bg-white/90 backdrop-blur-sm rounded-xl p-6 border border-emerald-100 shadow-soft" role="region" aria-labelledby="community-heading">
                            <div className="flex items-center space-x-3 mb-4">
                                <div className="bg-emerald-100 p-2 rounded-lg">
                                    <Users className="h-5 w-5 text-emerald-600" />
                                </div>
                                <h3 id="community-heading" className="font-semibold text-gray-900" role="heading" aria-level={3}>Community</h3>
                            </div>
                            <div className="space-y-2">
                                <p className="text-sm text-gray-600">Active in community</p>
                                <p className="text-sm text-gray-600">Respectful approach</p>
                                <p className="text-sm text-emerald-600 font-medium">Islamic values</p>
                            </div>
                        </div>
                    </div>
            {/* Loading */}
            {state.loading && (
                <div className="flex items-center justify-center py-12" role="status" aria-live="polite" aria-label="Loading matches">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" aria-hidden="true" />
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
                        onRefresh={handleRefresh}
                        refreshing={refreshing}
                    />
                )}

            {/* Matches Section */}
            {!state.loading &&
                !state.notEligible &&
                !('errorCode' in state && state.errorCode === 'account_suspended') &&
                state.items &&
                state.items.length > 0 && (
                    <div className="bg-white/90 backdrop-blur-sm rounded-xl p-8 border border-emerald-100 shadow-soft">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-2xl font-bold text-gray-900" role="heading" aria-level={2}>Your Matches</h2>
                            <div className="bg-emerald-100 text-emerald-800 text-sm font-semibold px-3 py-1 rounded-full">
                                {state.items.length} found
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6" role="list" aria-label="Match results">
                            {state.items.map((m, index) => (
                                <div
                                    key={m.id}
                                    role="listitem"
                                    tabIndex={0}
                                    aria-label={`Match ${index + 1}: ${m.firstName || 'Anonymous'} ${m.lastName || ''}, ${m.age ? `${m.age} years old` : ''} ${m.city ? `from ${m.city}` : ''}, ${m.compatibilityScorePct ? `${Math.round(m.compatibilityScorePct)}% compatibility` : ''}`}
                                    className="bg-gradient-to-br from-white to-emerald-25 border border-emerald-200 rounded-xl p-6 shadow-soft hover:shadow-md hover:scale-105 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 transition-all duration-200"
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            // Future: Could open match details
                                            console.log('Match selected:', m.id);
                                        }
                                    }}
                                >
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="flex-1">
                                            <h3 className="text-lg font-semibold text-gray-900 mb-1">
                                                {(m.firstName || '') + (m.lastName ? ` ${m.lastName}` : '')}
                                            </h3>
                                            <p className="text-sm text-gray-600 mb-2">
                                                {m.age ? `${m.age} years old` : null}
                                                {m.age && m.city ? ' • ' : null}
                                                {m.city || null}
                                            </p>
                                        </div>
                                        {typeof m.compatibilityScorePct === 'number' && (
                                            <div
                                                className="bg-emerald-500 text-white text-sm font-bold px-3 py-1 rounded-full"
                                                aria-label={`${Math.round(m.compatibilityScorePct)} percent compatibility`}
                                            >
                                                {Math.round(m.compatibilityScorePct)}%
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex items-center justify-between pt-4 border-t border-emerald-100">
                                        <div className="text-sm text-gray-600">
                                            {m.gender ? <span className="capitalize bg-gray-100 px-2 py-1 rounded text-xs">{m.gender.toLowerCase()}</span> : null}
                                        </div>
                                        {typeof m.matchRound === 'number' && (
                                            <span className="text-xs text-emerald-600 font-medium bg-emerald-50 px-2 py-1 rounded">
                                                Round {m.matchRound}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="mt-8 pt-6 border-t border-emerald-100">
                            {('lastRunAt' in state && state.lastRunAt) && (
                                <div className="text-sm text-gray-500 text-center">
                                    Last updated: {new Date(state.lastRunAt as string).toLocaleString()}
                                </div>
                            )}
                        </div>
                    </div>
                )}
                </div>
            </div>
        </IslamicBackground>
    );
}