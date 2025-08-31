'use client';

import { Heart, Clock, Users } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';
import { apiFetchClient } from '@/lib/net/apiFetch.client';
import { DashboardHeader } from '@/components/DashboardHeader';

interface Match {
  id: string;
  firstName: string;
  lastName: string;
  age: number;
  city: string;
  compatibilityScorePct: number;
  status: string;
  createdAt: string;
}

export default function DashboardPage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [connectionStatus, setConnectionStatus] = useState<'online' | 'offline'>('online');
  const [interestCount, setInterestCount] = useState(0);
  const [loadingTimeout, setLoadingTimeout] = useState(false);
  const router = useRouter();

  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    setError('');
    setLoadingTimeout(false);

    try {
      // Check authentication again before making API calls
      const authResponse = await apiFetchClient('/api/me');
      if (!authResponse.ok) {
        router.push('/');
        return;
      }

      // Load matches
      const matchesResponse = await apiFetchClient('/api/matches/me');
      if (matchesResponse.ok) {
        const matchesData = await matchesResponse.json();
        setMatches(matchesData.matches || []);
        
        // Calculate current interests (placeholder logic)
        const currentInterests = matchesData.matches?.filter((match: Match) => match.status === 'INTERESTED').length || 0;
        setInterestCount(currentInterests);
      } else {
        throw new Error('Failed to load matches');
      }

      setConnectionStatus('online');
    } catch (error: unknown) {
      console.error('Dashboard loading error:', error);
      setError("We couldn't load your dashboard. Please try again.");
      setConnectionStatus('offline');

      // Set fallback data
      setMatches([]);
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    // Set a timeout to show friendly message if loading takes too long
    const timeoutId = setTimeout(() => {
      setLoadingTimeout(true);
    }, 3000); // 3 seconds

    // Check if user is authenticated before loading dashboard data
    const checkAuthAndLoad = async () => {
      const authResponse = await apiFetchClient('/api/me');
      if (!authResponse.ok) {
        router.push('/');
        return;
      }
      await loadDashboardData();
    };

    checkAuthAndLoad().finally(() => {
      clearTimeout(timeoutId);
    });

    return () => clearTimeout(timeoutId);
  }, [loadDashboardData, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-sage-50">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center min-h-96">
            <div className="text-center max-w-md">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600 mx-auto mb-4"></div>
              {!loadingTimeout ? (
                <p className="text-gray-600">Loading your matches...</p>
              ) : (
                <div className="space-y-3">
                  <p className="text-gray-700 font-medium">This is taking longer than usual</p>
                  <p className="text-gray-600 text-sm">
                    We&apos;re having trouble connecting to our servers. Don&apos;t worry - we&apos;ll show you
                    your cached data in a moment, or you can try refreshing the page.
                  </p>
                  <button
                    onClick={() => window.location.reload()}
                    className="btn-outline text-sm mt-4"
                  >
                    Refresh Page
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-sage-50">
      <DashboardHeader />

      <main className="container mx-auto px-4 py-8">
        {/* Connection Status Banner */}
        {connectionStatus === 'offline' && (
          <div className="rounded-lg px-4 py-3 mb-6 flex items-center space-x-3 bg-red-50 border border-red-200 text-red-700">
            <div className="w-2 h-2 rounded-full bg-red-500"></div>
            <div className="flex-1">
              <p className="font-medium">Connection issues detected</p>
              <p className="text-sm opacity-90">
                We're showing you default information. Please check your internet connection and try refreshing.
              </p>
            </div>
            <button
              onClick={loadDashboardData}
              className="text-sm underline hover:no-underline"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Dashboard Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 text-center">
            <div className="bg-emerald-100 p-3 rounded-full w-12 h-12 mx-auto mb-3 flex items-center justify-center">
              <Heart className="h-6 w-6 text-emerald-600" />
            </div>
            <h3 className="text-2xl font-bold text-gray-900">{matches.length}</h3>
            <p className="text-gray-600">Pending Matches</p>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 text-center">
            <div className="bg-blue-100 p-3 rounded-full w-12 h-12 mx-auto mb-3 flex items-center justify-center">
              <Users className="h-6 w-6 text-blue-600" />
            </div>
            <h3 className="text-2xl font-bold text-gray-900">{interestCount}/2</h3>
            <p className="text-gray-600">Interests Shown</p>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 text-center">
            <div className="bg-purple-100 p-3 rounded-full w-12 h-12 mx-auto mb-3 flex items-center justify-center">
              <Clock className="h-6 w-6 text-purple-600" />
            </div>
            <h3 className="text-2xl font-bold text-gray-900">Active</h3>
            <p className="text-gray-600">Status</p>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">
            {error}
          </div>
        )}

        {/* Matches Section */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-900">Your Matches</h2>
            <button
              onClick={loadDashboardData}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm"
            >
              Refresh
            </button>
          </div>

          {matches.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-xl shadow-sm border border-gray-100">
              <Heart className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No pending matches</h3>
              <p className="text-gray-600">
                New matches will be generated during the next weekly cycle. Please check back soon!
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {matches.map((match, index) => (
                <div key={match.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow duration-200">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-3">
                        <h3 className="text-xl font-semibold text-gray-900">
                          {match.firstName} {match.lastName}
                        </h3>
                        <span className="bg-blue-50 text-blue-700 px-2 py-1 rounded-full text-xs font-medium">
                          Match #{index + 1}
                        </span>
                      </div>
                      <p className="text-gray-600 mb-3 flex items-center gap-1">
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        Age {match.age} • {match.city}
                      </p>
                      <div className="flex items-center gap-3">
                        <div className="bg-emerald-100 px-3 py-1.5 rounded-full">
                          <p className="text-emerald-700 font-semibold text-sm">
                            {match.compatibilityScorePct}% Compatible
                          </p>
                        </div>
                        <div className={`px-3 py-1.5 rounded-full text-sm font-medium ${
                          match.status === 'PENDING_REVIEW' 
                            ? 'bg-amber-50 text-amber-700 border border-amber-200' 
                            : 'bg-gray-50 text-gray-700 border border-gray-200'
                        }`}>
                          <div className="flex items-center gap-1.5">
                            <div className={`w-2 h-2 rounded-full ${
                              match.status === 'PENDING_REVIEW' ? 'bg-amber-400' : 'bg-gray-400'
                            }`}></div>
                            {match.status === 'PENDING_REVIEW' ? 'Awaiting Review' : match.status}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="text-right ml-4">
                      <div className="bg-gray-50 px-3 py-2 rounded-lg">
                        <p className="text-xs text-gray-500 mb-1">Matched on</p>
                        <p className="text-sm font-medium text-gray-900">
                          {new Date(match.createdAt).toLocaleDateString('en-US', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          })}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {matches.length > 0 && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-6">
                  <div className="text-center">
                    <h3 className="font-semibold text-emerald-900 mb-2">
                      Remember: Quality over Quantity
                    </h3>
                    <p className="text-emerald-700 text-sm">
                      You can express interest in up to 2 matches per round. Take your time to review each profile carefully.
                      After you complete this round, there will be a 7-day reflection period before new matches arrive.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}