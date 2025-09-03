'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetchClient, isNotEligible, ApiRequestError } from '@/src/lib/net/apiFetch.client';
import { SuspendedScreen } from '@/components/SuspendedScreen';
import { logger } from '@/lib/logging';
import { getErrorMessage } from '@/lib/ui/errorMap';
import { toUserMessage } from '@/lib/ui/errorUtils';
import { IslamicCard, StatCard } from '@/components/ui/IslamicCard';
import { IslamicButton } from '@/components/ui/IslamicButton';
import { getIslamicGreeting, getInitials, getMatchMessage, getNextPrayerTime } from '@/lib/utils';
import { Heart, Users, Sparkles, RefreshCw, Settings, Clock, MapPin } from 'lucide-react';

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
    return Object.prototype.hasOwnProperty.call(NEXT_TO_ROUTE, next) ? NEXT_TO_ROUTE[next]! : '/onboarding/contact';
}

function ctaFor(next: string): string {
    return Object.prototype.hasOwnProperty.call(NEXT_TO_CTA, next) ? NEXT_TO_CTA[next]! : 'Continue Setup';
}

/** Enhanced CTA for NOT_ELIGIBLE with Islamic styling */
function CTAPanel({ next, message }: { next: string; message?: string }) {
    const router = useRouter();
    return (
        <IslamicCard variant="gradient" pattern="arabesque" className="mb-8 animate-slide-up">
            <div className="text-center">
                <div className="bg-emerald-100 p-3 rounded-2xl w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                    <Settings className="h-8 w-8 text-emerald-600 animate-breathing" />
                </div>
                <h3 className="text-2xl font-semibold text-gray-900 mb-3">Complete Your Profile</h3>
                <p className="text-lg text-gray-600 mb-2">{getIslamicGreeting()}</p>
                {message ? <p className="text-emerald-700 mb-6">{message}</p> : 
                    <p className="text-gray-600 mb-6">We're preparing your matches as soon as your profile is ready.</p>
                }
                <IslamicButton
                    onClick={() => router.push(routeFor(next))}
                    variant="primary"
                    size="lg"
                    pattern
                    rightIcon={<Sparkles className="h-5 w-5" />}
                >
                    {ctaFor(next)}
                </IslamicButton>
            </div>
        </IslamicCard>
    );
}

/** Enhanced Empty-state with Islamic styling */
function EmptyState({ lastRunAt, traceId }: { lastRunAt?: string | null; traceId?: string }) {
    const router = useRouter();
    const nextPrayer = getNextPrayerTime();
    
    return (
        <IslamicCard variant="gradient" pattern="subtle" className="text-center py-12 animate-fade-in" data-testid="empty-state">
            <div className="mb-8">
                <div className="bg-gradient-to-br from-emerald-100 to-emerald-50 p-4 rounded-3xl w-20 h-20 mx-auto mb-6 flex items-center justify-center shadow-islamic-md">
                    <Heart className="w-10 h-10 text-emerald-600 animate-breathing" />
                    <Sparkles className="absolute w-6 h-6 text-gold-500 animate-pulse-soft" style={{transform: 'translate(15px, -15px)'}} />
                </div>
                <h3 className="text-2xl font-semibold text-gray-900 mb-3">Your Journey Begins Soon</h3>
                <p className="text-lg text-gray-600 mb-4">
                    We're carefully reviewing profiles to find your perfect match.
                </p>
                <p className="text-emerald-600 font-medium mb-6">
                    "And We have made you into nations and tribes so that you may know one another." - Quran 49:13
                </p>
                
                {/* Prayer time reminder */}
                <div className="bg-white/50 backdrop-blur-sm border border-emerald-100 rounded-2xl p-4 mb-6 inline-block">
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Clock className="h-4 w-4 text-emerald-600" />
                        <span>Next prayer: {nextPrayer.name} in {nextPrayer.remaining}</span>
                    </div>
                </div>
            </div>

            {lastRunAt && (
                <div className="text-sm text-emerald-600 mb-6 bg-emerald-50 px-4 py-2 rounded-full inline-block">
                    Last checked: {new Date(lastRunAt).toLocaleString()}
                </div>
            )}

            <div className="flex flex-wrap gap-4 justify-center">
                <IslamicButton
                    onClick={() => router.push('/onboarding/phase2')}
                    variant="secondary"
                    leftIcon={<Settings className="h-4 w-4" />}
                >
                    Improve Profile
                </IslamicButton>
                <IslamicButton
                    onClick={() => window.location.reload()}
                    variant="outline"
                    leftIcon={<RefreshCw className="h-4 w-4" />}
                >
                    Refresh Matches
                </IslamicButton>
            </div>

            {traceId && (
                <div className="text-xs text-gray-400 mt-6">
                    Trace: {traceId}
                </div>
            )}
        </IslamicCard>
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
            } catch (err: any) {
                // Network errors -> graceful empty, no toasts
                const errorMessage = toUserMessage(err, getErrorMessage('server_error'));
                logger.error('dashboard.fetch_error', { error: errorMessage, traceId: err?.traceId });
                if (!cancelled) setState({ loading: false, items: [], lastRunAt: null });
            }
        })();

        return () => {
            cancelled = true;
        };
    }, []);

    // Enhanced shell with Islamic design
    return (
        <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-gold-50/30 bg-islamic-pattern">
            <div className="max-w-6xl mx-auto p-6">
                {/* Enhanced header */}
                <div className="text-center mb-8 animate-fade-in">
                    <h1 className="font-heading text-4xl font-bold text-gradient-islamic mb-2">Your Matches</h1>
                    <p className="text-lg text-gray-600">{getIslamicGreeting()}</p>
                </div>

                {/* Loading */}
                {state.loading && (
                    <IslamicCard variant="gradient" pattern="subtle" className="text-center py-12">
                        <div className="flex items-center justify-center mb-4">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600" />
                        </div>
                        <p className="text-gray-600">Finding your perfect matches...</p>
                        <p className="text-sm text-emerald-600 mt-2">"And Allah knows best what is good for you."</p>
                    </IslamicCard>
                )}

                {/* Suspended */}
                {!state.loading && state.errorCode === 'account_suspended' && (
                    <SuspendedScreen traceId={('traceId' in state && state.traceId) || undefined} />
                )}

                {/* NOT_ELIGIBLE → Enhanced CTA */}
                {!state.loading && !('errorCode' in state && state.errorCode === 'account_suspended') && state.notEligible && (
                    <>
                        <CTAPanel next={state.notEligible.next} message={state.notEligible.message} />
                        <IslamicCard variant="bordered" pattern="geometric" className="text-center py-12">
                            <div className="opacity-60">
                                <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                                <p className="text-gray-500">Your matches will appear here once your profile is complete.</p>
                                <p className="text-sm text-emerald-600 mt-2">"Patience is the key to relief."</p>
                            </div>
                        </IslamicCard>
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

                {/* Enhanced Matches Grid */}
                {!state.loading &&
                    !state.notEligible &&
                    !('errorCode' in state && state.errorCode === 'account_suspended') &&
                    state.items &&
                    state.items.length > 0 && (
                        <div>
                            {/* Stats Overview */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                                <StatCard
                                    icon={<Users className="h-6 w-6 text-emerald-600" />}
                                    value={state.items.length}
                                    label="New Matches"
                                    trend="up"
                                />
                                <StatCard
                                    icon={<Heart className="h-6 w-6 text-rose-600" />}
                                    value={`${Math.round(state.items.reduce((sum, m) => sum + (m.compatibilityScorePct || 0), 0) / state.items.length)}%`}
                                    label="Avg. Compatibility"
                                    trend="up"
                                />
                                <StatCard
                                    icon={<Sparkles className="h-6 w-6 text-gold-600" />}
                                    value={state.items.filter(m => (m.compatibilityScorePct || 0) >= 75).length}
                                    label="Strong Matches"
                                    trend="neutral"
                                />
                            </div>

                            <h2 className="text-3xl font-bold text-gray-900 mb-6 text-center">
                                Your Matches <span className="text-emerald-600">({state.items.length})</span>
                            </h2>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                                {state.items.map((m, idx) => {
                                    const matchMsg = getMatchMessage(m.compatibilityScorePct || 0);
                                    const fullName = (m.firstName || '') + (m.lastName ? ` ${m.lastName}` : '');
                                    
                                    return (
                                        <div key={m.id} className="animate-slide-up" style={{animationDelay: `${idx * 0.1}s`}}>
                                            <IslamicCard 
                                                variant="bordered" 
                                                pattern={m.compatibilityScorePct && m.compatibilityScorePct >= 75 ? 'arabesque' : 'geometric'}
                                                hoverable
                                                className="h-full"
                                            >
                                                {/* Profile Header */}
                                                <div className="text-center mb-4">
                                                    <div className="bg-gradient-to-br from-emerald-100 to-emerald-50 w-16 h-16 rounded-2xl mx-auto mb-3 flex items-center justify-center shadow-md">
                                                        <span className="text-2xl font-bold text-emerald-600">
                                                            {getInitials(fullName)}
                                                        </span>
                                                    </div>
                                                    <h3 className="text-xl font-semibold text-gray-900 mb-1">
                                                        {fullName}
                                                    </h3>
                                                    <div className="flex items-center justify-center gap-2 text-gray-600 mb-2">
                                                        {m.age && <span>{m.age} years</span>}
                                                        {m.age && m.city && <span>•</span>}
                                                        {m.city && (
                                                            <div className="flex items-center gap-1">
                                                                <MapPin className="h-3 w-3" />
                                                                <span>{m.city}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Compatibility Score */}
                                                {typeof m.compatibilityScorePct === 'number' && (
                                                    <div className="text-center mb-4">
                                                        <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full ${
                                                            m.compatibilityScorePct >= 90 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                                                            m.compatibilityScorePct >= 75 ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                                                            m.compatibilityScorePct >= 60 ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                                                            'bg-gray-50 text-gray-700 border border-gray-200'
                                                        }`}>
                                                            <span className="font-bold text-lg">{Math.round(m.compatibilityScorePct)}%</span>
                                                            <span className="text-sm font-medium">{matchMsg.text}</span>
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Match Details */}
                                                <div className="text-center text-sm text-gray-600 mb-4">
                                                    {m.gender && <span className="capitalize">{m.gender.toLowerCase()}</span>}
                                                    {typeof m.matchRound === 'number' && (
                                                        <span className="ml-2 bg-gray-100 px-2 py-1 rounded-full">
                                                            Round {m.matchRound}
                                                        </span>
                                                    )}
                                                </div>

                                                {/* Action Buttons */}
                                                <div className="flex gap-2">
                                                    <IslamicButton variant="outline" size="sm" fullWidth>
                                                        View Profile
                                                    </IslamicButton>
                                                    <IslamicButton variant="primary" size="sm" fullWidth>
                                                        Show Interest
                                                    </IslamicButton>
                                                </div>
                                            </IslamicCard>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Footer Info */}
                            <div className="text-center mt-12 space-y-2">
                                {('lastRunAt' in state && state.lastRunAt) && (
                                    <div className="inline-flex items-center gap-2 bg-emerald-50 px-4 py-2 rounded-full">
                                        <Clock className="h-4 w-4 text-emerald-600" />
                                        <span className="text-sm text-emerald-700">
                                            Last updated: {new Date(state.lastRunAt as string).toLocaleString()}
                                        </span>
                                    </div>
                                )}
                                {('traceId' in state && state.traceId) && (
                                    <div className="text-xs text-gray-400">
                                        Trace: {String(state.traceId)}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
            </div>
        </div>
    );
}