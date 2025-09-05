'use client';

import { useCallback, useEffect, useState, useRef } from 'react';
import { apiFetchClient } from '@/lib/net/apiFetch.client';
import { supabase } from '@/lib/supabase';
import type { SeekerMatch } from '@/types';
import Link from 'next/link';
import { getErrorMessage } from '@/lib/ui/errorMap';

type NotEligible = { code: 'NOT_ELIGIBLE'; next: 'contact'|'phase1'|'phase2'; traceId?: string };

/**
 * Main matches page component that displays user's potential matches
 * Handles loading, error states, onboarding completion, and real-time updates
 */
export default function MatchesPage() {
    const [matches, setMatches] = useState<SeekerMatch[]>([]);
    const [lastRunAt, setLastRunAt] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [ctaNext, setCtaNext] = useState<NotEligible['next'] | null>(null);
    const [suspended, setSuspended] = useState(false);
    const [err, setErr] = useState<string>('');
    const abortControllerRef = useRef<AbortController | null>(null);

    /**
     * Fetches user's matches from the API with proper error handling and abort support
     * Handles NOT_ELIGIBLE, ACCOUNT_SUSPENDED, and network error states
     */
    const loadMatches = useCallback(async (signal?: AbortSignal) => {
        setErr('');
        try {
            const res = await apiFetchClient('/api/matches/me', { signal });
            const data = await res.json();

            // Check if request was aborted to prevent stale state updates
            if (signal?.aborted) return;

            // User needs to complete onboarding steps
            if (data?.code === 'NOT_ELIGIBLE') {
                setCtaNext(data.next);
                setMatches([]);
                setLastRunAt(null);
                return;
            }

            // Account has been suspended by admin
            if (res.status === 403 && data?.code === 'ACCOUNT_SUSPENDED') {
                setSuspended(true);
                return;
            }

            // Success: update matches and metadata
            if (data?.ok) {
                setMatches(Array.isArray(data.matches) ? data.matches : []);
                setLastRunAt(data.lastRunAt ?? null);
                setCtaNext(null);
            } else {
                setErr(getErrorMessage('server_error'));
            }
        } catch (e: any) {
            // Only handle non-abort errors to prevent error states during cleanup
            if (e?.name !== 'AbortError' && !signal?.aborted) {
                setErr(getErrorMessage('network_error'));
            }
        } finally {
            // Update loading states only if request wasn't aborted
            if (!signal?.aborted) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, []);

    /**
     * Handles manual refresh of matches with loading state management
     * Prevents concurrent refreshes and manages abort controller
     */
    const handleRefresh = useCallback(async () => {
        if (refreshing) return;
        
        setRefreshing(true);
        const controller = new AbortController();
        abortControllerRef.current = controller;
        
        await loadMatches(controller.signal);
    }, [loadMatches, refreshing]);

    /**
     * Global keyboard shortcuts for the matches page
     * Cmd/Ctrl+R: Refresh matches
     * Escape: Clear focus from current element
     */
    const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
        if (e.key === 'r' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            handleRefresh();
        } else if (e.key === 'Escape') {
            // Clear focus from current element for better UX
            (e.currentTarget as HTMLElement).blur();
        }
    }, [handleRefresh]);

    useEffect(() => {
        // Create abort controller for initial load to prevent memory leaks
        const controller = new AbortController();
        abortControllerRef.current = controller;
        
        // Load matches on component mount
        void loadMatches(controller.signal);

        // Set up real-time subscription for new matches
        // This ensures users see new matches immediately without manual refresh
        const channel = supabase
            .channel('matches-updates')
            .on(
                'postgres_changes',
                { event: 'INSERT', schema: 'public', table: 'matches' },
                () => {
                    // Create new controller for realtime update to prevent stale requests
                    const realtimeController = new AbortController();
                    abortControllerRef.current = realtimeController;
                    void loadMatches(realtimeController.signal);
                }
            )
            .subscribe();

        return () => {
            // Critical cleanup: abort all ongoing requests and remove channel
            // This prevents memory leaks and stale state updates
            controller.abort();
            if (abortControllerRef.current) {
                abortControllerRef.current.abort();
            }
            supabase.removeChannel(channel);
        };
    }, [loadMatches]); // Empty dependency array prevents infinite loops while maintaining functionality

    if (loading) {
        return (
            <div className="p-6" onKeyDown={handleKeyDown} tabIndex={-1}>
                <div className="flex items-center justify-center py-12" role="status" aria-live="polite" aria-label="Loading matches">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" aria-hidden="true" />
                    <span className="ml-3 text-gray-600">Loading matches…</span>
                </div>
            </div>
        );
    }

    if (suspended) {
        return (
            <div className="p-6" onKeyDown={handleKeyDown} tabIndex={-1}>
                <div className="card bg-red-50 border-red-200" role="alert" aria-labelledby="suspended-heading">
                    <h2 id="suspended-heading" className="font-semibold text-red-800 mb-2" role="heading" aria-level={1}>⚠️ Account suspended</h2>
                    <p className="text-red-700">Please contact support if you believe this is a mistake.</p>
                </div>
            </div>
        );
    }

    // Show onboarding completion prompt when user hasn't finished required steps
    if (ctaNext) {
        const route =
            ctaNext === 'contact'
                ? '/onboarding/contact'
                : ctaNext === 'phase1'
                    ? '/onboarding/phase1'
                    : '/onboarding/phase2';

        return (
            <div className="p-6 space-y-4" onKeyDown={handleKeyDown} tabIndex={-1}>
                <div className="card" role="region" aria-labelledby="onboarding-heading">
                    <h2 id="onboarding-heading" className="text-xl font-semibold mb-2" role="heading" aria-level={1}>Complete onboarding</h2>
                    <p className="text-gray-600 mb-4">
                        Finish the next step so we can generate your matches.
                    </p>
                    <Link 
                        className="btn-primary inline-block focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2" 
                        href={route}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                e.currentTarget.click();
                            }
                        }}
                    >
                        Continue onboarding
                    </Link>
                </div>
                {/* keep shell visible */}
                <div className="grid grid-cols-1 gap-4" role="region" aria-label="Match placeholder">
                    <div className="card text-gray-500" aria-live="polite">
                        Your matches will appear here once onboarding is complete.
                    </div>
                </div>
            </div>
        );
    }

    // Show empty state when user is eligible but has no matches yet
    if (!matches.length) {
        return (
            <div className="p-6 space-y-4" onKeyDown={handleKeyDown} tabIndex={-1}>
                {err && (
                    <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 px-4 py-3 rounded-lg text-sm" role="alert" aria-live="assertive">
                        ⚠️ {err}
                    </div>
                )}
                <div className="card" role="region" aria-labelledby="empty-heading">
                    <h2 id="empty-heading" className="text-lg font-semibold mb-1" role="heading" aria-level={1}>No matches yet</h2>
                    <p className="text-gray-600">
                        We'll notify you when new matches are available.
                        {lastRunAt ? (
                            <> Last updated at <span className="font-medium">{new Date(lastRunAt).toLocaleString()}</span>.</>
                        ) : null}
                    </p>
                    <div className="mt-4 flex gap-3" role="group" aria-label="Match actions">
                        <Link 
                            href="/onboarding/phase2" 
                            className="btn-secondary focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    e.currentTarget.click();
                                }
                            }}
                        >
                            Improve Profile
                        </Link>
                        <button 
                            onClick={handleRefresh} 
                            disabled={refreshing}
                            className="btn-primary focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                            aria-label={refreshing ? "Refreshing matches" : "Refresh matches"}
                        >
                            {refreshing && (
                                <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                            )}
                            {refreshing ? 'Refreshing...' : 'Refresh Matches'}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // Display matches in a responsive grid with refresh functionality
    return (
        <div className="p-6 space-y-4" onKeyDown={handleKeyDown} tabIndex={-1}>
            <div className="flex items-center justify-between">
                {lastRunAt && (
                    <p className="text-sm text-gray-500">Last updated: {new Date(lastRunAt).toLocaleString()}</p>
                )}
                <button 
                    onClick={handleRefresh} 
                    disabled={refreshing}
                    className="btn-secondary text-sm focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    aria-label={refreshing ? "Refreshing matches" : "Refresh matches"}
                >
                    {refreshing && (
                        <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                    )}
                    {refreshing ? 'Refreshing...' : 'Refresh'}
                </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="list" aria-label="Match results">
                {matches.map((m, index) => (
                    <div 
                        key={m.id} 
                        className="card hover:shadow-md transition focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2" 
                        role="listitem"
                        tabIndex={0}
                        aria-label={`Match ${index + 1}: ${m.firstName} ${m.lastName}, ${m.age} years old from ${m.city}, ${m.compatibilityScorePct}% compatibility, status: ${m.status}`}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                // Future: Could open match details
                                console.log('Match selected:', m.id);
                            }
                        }}
                    >
                        <h3 className="font-semibold" role="heading" aria-level={3}>
                            {m.firstName} {m.lastName}
                        </h3>
                        <p className="text-gray-600 text-sm">{m.age} • {m.city}</p>
                        <div className="mt-2 text-sm space-y-1">
                            <div className="flex justify-between items-center">
                                <span>Compatibility:</span>
                                <span className="font-medium bg-green-100 text-green-800 px-2 py-1 rounded text-xs" aria-label={`${m.compatibilityScorePct} percent compatibility`}>
                                    {m.compatibilityScorePct}%
                                </span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span>Status:</span>
                                <span className="font-medium capitalize bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs">
                                    {m.status}
                                </span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
            {matches.length > 0 && (
                <div className="text-center text-sm text-gray-500 mt-6" aria-live="polite">
                    Showing {matches.length} match{matches.length !== 1 ? 'es' : ''}
                </div>
            )}
        </div>
    );
}