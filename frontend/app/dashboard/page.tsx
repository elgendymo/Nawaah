'use client';

import { Heart, Clock, Users, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { apiClient } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { CooldownBanner } from '@/components/CooldownBanner';
import { DashboardHeader } from '@/components/DashboardHeader';
import { EmptyState } from '@/components/EmptyState';
import { Match, CooldownStatus, DecisionType } from '@/types';
import { MatchCard } from '@/components/MatchCard';
import { SuspendedScreen } from '@/components/SuspendedScreen';

export default function DashboardPage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [cooldownStatus, setCooldownStatus] = useState<CooldownStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [suspended, setSuspended] = useState(false);
  const [interestCount, setInterestCount] = useState(0);
  const [loadingTimeout, setLoadingTimeout] = useState(false);
  const router = useRouter();

  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    setError('');
    setLoadingTimeout(false);

    try {
      // Check authentication again before making API calls
      const isAuth = await apiClient.isAuthenticated();
      if (!isAuth) {
        router.push('/');
        return;
      }

      const [matchesData, cooldownData] = await Promise.all([
        apiClient.getMatches(),
        apiClient.getCooldownStatus()
      ]);

      setMatches(matchesData as unknown as Match[]);
      const currentInterests = (matchesData as unknown as Match[]).filter(() => false).length; // Placeholder
      setInterestCount(currentInterests);

      setCooldownStatus(cooldownData);
    } catch (error: unknown) {
      console.error('Dashboard loading error:', error);

      if (!navigator.onLine || (axios.isAxiosError(error) && error.code === 'ERR_NETWORK')) {
        setError('Unable to connect. Please check your internet connection and try again.');
      } else {
        const err = error as { response?: { data?: { error?: string; code?: string }; status?: number } };
        if (err.response?.data?.code === 'account_suspended') {
          setSuspended(true);
        } else if (err.response?.data?.error) {
          setError(err.response.data.error);
        }
      }

      // Set fallback data
      setMatches([]);
      setCooldownStatus({ inCooldown: false });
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
      const isAuth = await apiClient.isAuthenticated();
      if (!isAuth) {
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

  useEffect(() => {
    let channel: any;
    apiClient.getMe().then((me) => {
      channel = supabase
        .channel('matches_changes')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'matches', filter: `seeker_id=eq.${me.id}` },
          () => {
            loadDashboardData();
          }
        )
        .subscribe();
    });
    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [loadDashboardData]);

  const handleMatchDecision = async (matchId: string, decision: DecisionType, notes?: string) => {
    try {
      await apiClient.makeMatchDecision(matchId, { decision, notes });

      // Update local state
      setMatches(prev => prev.filter(match => match.id !== matchId));

      if (decision === DecisionType.INTERESTED) {
        setInterestCount(prev => prev + 1);
      }

      // Show success message or handle UI update

    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: string } } };
      setError(error.response?.data?.error || "We couldn't save your decision. Please try again.");
    }
  };

  if (suspended) {
    return <SuspendedScreen />;
  }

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
        {/* Cooldown Banner */}
        {cooldownStatus?.inCooldown && (
          <CooldownBanner cooldownStatus={cooldownStatus} />
        )}

        {/* Dashboard Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="card text-center">
            <div className="bg-emerald-100 p-3 rounded-full w-12 h-12 mx-auto mb-3 flex items-center justify-center">
              <Heart className="h-6 w-6 text-emerald-600" />
            </div>
            <h3 className="text-2xl font-bold text-gray-900">{matches.length}</h3>
            <p className="text-gray-600">Pending Matches</p>
          </div>

          <div className="card text-center">
            <div className="bg-blue-100 p-3 rounded-full w-12 h-12 mx-auto mb-3 flex items-center justify-center">
              <Users className="h-6 w-6 text-blue-600" />
            </div>
            <h3 className="text-2xl font-bold text-gray-900">{interestCount}/2</h3>
            <p className="text-gray-600">Interests Shown</p>
          </div>

          <div className="card text-center">
            <div className="bg-purple-100 p-3 rounded-full w-12 h-12 mx-auto mb-3 flex items-center justify-center">
              <Clock className="h-6 w-6 text-purple-600" />
            </div>
            <h3 className="text-2xl font-bold text-gray-900">
              {cooldownStatus?.inCooldown ? 'In Cooldown' : 'Active'}
            </h3>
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
            <h2 className="text-2xl font-bold text-gray-900">Your Matches ({matches.length})</h2>
            <button
              onClick={loadDashboardData}
              className="btn-outline flex items-center space-x-1 text-sm"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Refresh</span>
            </button>
          </div>

          {matches.length === 0 ? (
            <EmptyState
              title="No pending matches"
              description={
                cooldownStatus?.inCooldown
                  ? "You're in your reflection period. New matches will arrive after the cooldown ends."
                  : "No matches yet, please wait."
              }
              icon={Heart}
            />
          ) : (
            <div className="space-y-6">
              {matches.map((match, index) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  onDecision={handleMatchDecision}
                  canShowInterest={interestCount < 2}
                  matchNumber={index + 1}
                />
              ))}

              {matches.length > 0 && (
                <div className="card bg-emerald-50 border-emerald-200">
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
