'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetchClient } from '@/lib/net/apiFetch.client';
import { supabase } from '@/lib/supabase';
import type { SeekerMatch } from '@/types';
import Link from 'next/link';
import { getErrorMessage } from '@/lib/ui/errorMap';

type NotEligible = { code: 'NOT_ELIGIBLE'; next: 'contact'|'phase1'|'phase2'; traceId?: string };

export default function MatchesPage() {
    const [matches, setMatches] = useState<SeekerMatch[]>([]);
    const [lastRunAt, setLastRunAt] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [ctaNext, setCtaNext] = useState<NotEligible['next'] | null>(null);
    const [suspended, setSuspended] = useState(false);
    const [err, setErr] = useState<string>('');

    const loadMatches = useCallback(async () => {
        setErr('');
        try {
            const res = await apiFetchClient('/api/matches/me'); // must NOT throw on 200
            const data = await res.json();

            if (data?.code === 'NOT_ELIGIBLE') {
                setCtaNext(data.next);
                setMatches([]);
                setLastRunAt(null);
                return;
            }

            if (res.status === 403 && data?.code === 'ACCOUNT_SUSPENDED') {
                setSuspended(true);
                return;
            }

            if (data?.ok) {
                setMatches(Array.isArray(data.matches) ? data.matches : []);
                setLastRunAt(data.lastRunAt ?? null);
                setCtaNext(null);
            } else {
                setErr(getErrorMessage('server_error'));
            }
        } catch {
            // network/parse error -> empty state + message
            setErr(getErrorMessage('network_error'));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        // Call async function in useEffect
        void loadMatches();

        // realtime refresh on inserted matches
        const channel = supabase
            .channel('matches-updates')
            .on(
                'postgres_changes',
                { event: 'INSERT', schema: 'public', table: 'matches' },
                () => {
                    // Handle async callback properly
                    void loadMatches();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [loadMatches]);

    if (loading) {
        return <div className="p-6 text-gray-600">Loading matches…</div>;
    }

    if (suspended) {
        return (
            <div className="p-6">
                <div className="card bg-red-50 border-red-200">
                    <h2 className="font-semibold text-red-800 mb-2">Account suspended</h2>
                    <p className="text-red-700">Please contact support if you believe this is a mistake.</p>
                </div>
            </div>
        );
    }

    // CTA panel for onboarding
    if (ctaNext) {
        const route =
            ctaNext === 'contact'
                ? '/onboarding/contact'
                : ctaNext === 'phase1'
                    ? '/onboarding/phase1'
                    : '/onboarding/phase2';

        return (
            <div className="p-6 space-y-4">
                <div className="card">
                    <h2 className="text-xl font-semibold mb-2">Complete onboarding</h2>
                    <p className="text-gray-600 mb-4">
                        Finish the next step so we can generate your matches.
                    </p>
                    <Link className="btn-primary inline-block" href={route}>
                        Continue onboarding
                    </Link>
                </div>
                {/* keep shell visible */}
                <div className="grid grid-cols-1 gap-4">
                    <div className="card text-gray-500">Your matches will appear here once onboarding is complete.</div>
                </div>
            </div>
        );
    }

    // Empty state
    if (!matches.length) {
        return (
            <div className="p-6 space-y-4">
                {err && (
                    <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 px-4 py-3 rounded-lg text-sm">
                        {err}
                    </div>
                )}
                <div className="card">
                    <h2 className="text-lg font-semibold mb-1">No matches yet</h2>
                    <p className="text-gray-600">
                        We’ll notify you when new matches are available.
                        {lastRunAt ? (
                            <> Last updated at <span className="font-medium">{new Date(lastRunAt).toLocaleString()}</span>.</>
                        ) : null}
                    </p>
                    <div className="mt-4 flex gap-3">
                        <Link href="/onboarding/phase2" className="btn-secondary">Improve Profile</Link>
                        <button onClick={loadMatches} className="btn-primary">Refresh Matches</button>
                    </div>
                </div>
            </div>
        );
    }

    // Matches grid
    return (
        <div className="p-6 space-y-4">
            {lastRunAt && (
                <p className="text-sm text-gray-500">Last updated: {new Date(lastRunAt).toLocaleString()}</p>
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {matches.map((m) => (
                    <div key={m.id} className="card hover:shadow-md transition">
                        <h3 className="font-semibold">
                            {m.firstName} {m.lastName}
                        </h3>
                        <p className="text-gray-600 text-sm">{m.age} • {m.city}</p>
                        <div className="mt-2 text-sm">
                            <div>Score: <span className="font-medium">{m.compatibilityScorePct}%</span></div>
                            <div>Status: <span className="font-medium">{m.status}</span></div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}