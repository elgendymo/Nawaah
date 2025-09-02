'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetchClient, isNotEligible } from '@/lib/net/apiFetch.client';
import { SuspendedScreen } from '@/components/SuspendedScreen';
import { logger } from '@/lib/logging';

interface State {
  loading: boolean;
  errorCode?: string;
  traceId?: string;
  items?: any[];
  lastRunAt?: string | null;
  notEligible?: {
    next: string;
    message: string;
  };
}

// CTA Panel Component for not eligible states
function CTAPanel({ next, message }: { next: string; message: string }) {
  const router = useRouter();
  
  const getRouteForNext = (next: string) => {
    switch (next) {
      case 'contact':
      case 'collect_contact':
        return '/onboarding/contact';
      case 'phase1':
        return '/onboarding/phase1';
      case 'phase2':
        return '/onboarding/phase2';
      default:
        return '/onboarding/contact';
    }
  };

  const getActionText = (next: string) => {
    switch (next) {
      case 'contact':
      case 'collect_contact':
        return 'Complete Contact Info';
      case 'phase1':
        return 'Complete Basic Profile';
      case 'phase2':
        return 'Complete Preferences';
      default:
        return 'Continue Setup';
    }
  };

  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6">
      <h3 className="text-lg font-semibold text-blue-900 mb-2">Complete Your Profile</h3>
      <p className="text-blue-700 mb-4">{message}</p>
      <button
        onClick={() => router.push(getRouteForNext(next))}
        className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition-colors"
      >
        {getActionText(next)}
      </button>
    </div>
  );
}

// Empty State Component for no matches
function EmptyState({ lastRunAt, traceId }: { lastRunAt?: string | null; traceId?: string }) {
  const router = useRouter();

  return (
    <div className="text-center py-12" data-testid="empty-state">
      <div className="mb-8">
        <div className="w-16 h-16 bg-gray-200 rounded-full mx-auto mb-4 flex items-center justify-center">
          <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
          </svg>
        </div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">No matches yet</h3>
        <p className="text-gray-500 mb-6">
          We'll notify you when new matches are available based on your preferences.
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
  const [state, setState] = useState<State>({ loading: true });

  useEffect(() => {
    const fetchMatches = async () => {
      try {
        const r = await apiFetchClient('/api/matches/me', { method: 'GET' });
        const j = await r.json();
        
        // Check if user is not eligible - this is now a successful 200 response, not an error
        if (isNotEligible(j)) {
          // Log telemetry for NOT_ELIGIBLE state
          logger.userAction('dashboard.not_eligible', {
            next: j.next,
            traceId: j.traceId
          });
          
          setState({ 
            loading: false, 
            notEligible: { 
              next: j.next, 
              message: j.message || '' 
            },
            traceId: j.traceId
          });
          return;
        }
        
        // Handle successful response with matches data
        if (j?.ok) {
          const matches = j.matches || [];
          
          // Log telemetry for empty state (eligible but no matches)
          if (matches.length === 0) {
            logger.userAction('dashboard.empty', {
              traceId: j.traceId,
              lastRunAt: j.lastRunAt
            });
          }
          
          setState({ 
            loading: false, 
            items: matches, 
            lastRunAt: j.lastRunAt, 
            traceId: j.traceId 
          });
          return;
        }
        
        // Handle other error responses (but not NOT_ELIGIBLE)
        if (j?.errorCode === 'account_suspended') {
          setState({ loading: false, errorCode: 'account_suspended', traceId: j?.traceId });
          return;
        }
        
        // For any other error, just show empty state (graceful degradation)
        setState({ 
          loading: false, 
          items: [], 
          traceId: j?.traceId 
        });
        
      } catch (e: any) {
        // Network errors - show empty state instead of error toast
        console.warn('Network error fetching matches:', e);
        setState({ 
          loading: false, 
          items: [], 
          traceId: e?.traceId 
        });
      }
    };

    fetchMatches();
  }, []);

  // Always render the dashboard shell with header/footer/grid visible
  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* Loading state */}
      {state.loading && (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="ml-3 text-gray-600">Loading your matches…</span>
        </div>
      )}

      {/* Account suspended - special case */}
      {!state.loading && state.errorCode === 'account_suspended' && (
        <SuspendedScreen traceId={state.traceId} />
      )}

      {/* Not eligible state - show CTA panel with grid still visible */}
      {!state.loading && state.notEligible && (
        <>
          <CTAPanel 
            next={state.notEligible.next} 
            message={state.notEligible.message} 
          />
          {/* Show empty grid shell */}
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center text-gray-500">
            <p>Your matches will appear here once your profile is complete.</p>
          </div>
        </>
      )}

      {/* Empty state - no matches but user is eligible */}
      {!state.loading && !state.notEligible && state.errorCode !== 'account_suspended' && (!state.items || state.items.length === 0) && (
        <EmptyState lastRunAt={state.lastRunAt} traceId={state.traceId} />
      )}

      {/* Matches found - render match grid */}
      {!state.loading && !state.notEligible && state.errorCode !== 'account_suspended' && state.items && state.items.length > 0 && (
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-6">
            Your Matches ({state.items.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {state.items.map((match: any) => (
              <div
                key={match.id}
                className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                      {match.firstName} {match.lastName}
                    </h3>
                    <p className="text-sm text-gray-500">
                      {match.age && `${match.age} years old`}
                      {match.age && match.city && ' • '}
                      {match.city}
                    </p>
                  </div>
                  {match.compatibilityScorePct && (
                    <div className="bg-blue-100 text-blue-800 text-sm font-medium px-2 py-1 rounded">
                      {Math.round(match.compatibilityScorePct)}%
                    </div>
                  )}
                </div>
                
                <div className="text-sm text-gray-600 mb-4">
                  {match.gender && <span className="capitalize">{match.gender.toLowerCase()}</span>}
                  {match.matchRound && (
                    <span className="text-gray-400 ml-2">
                      Round {match.matchRound}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
          
          {state.lastRunAt && (
            <div className="text-sm text-gray-500 text-center mt-8">
              Last updated: {new Date(state.lastRunAt).toLocaleString()}
            </div>
          )}
          
          {state.traceId && (
            <div className="text-xs text-gray-400 text-center mt-2">
              Trace: {state.traceId}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

