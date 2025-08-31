'use client';

import { Heart, Clock, Users } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';
import { apiFetchClient } from '@/lib/net/apiFetch.client';
import { AppShell } from '@/components/layout/AppShell';
import { CooldownBanner } from '@/components/CooldownBanner';
import { EmptyState } from '@/components/EmptyState';
import { Match, CooldownStatus, DecisionType } from '@/types';
import { MatchCard } from '@/components/MatchCard';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import { IslamicBackground } from '@/components/ui/IslamicPatterns';
import { IslamicCard, StatCard } from '@/components/ui/IslamicCard';
import { IslamicQuote, IslamicGreeting, PrayerTimes } from '@/components/ui/IslamicQuote';
import { InViewAnimation, StaggeredAnimation } from '@/components/ui/IslamicAnimations';

export default function DashboardPage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [cooldownStatus, setCooldownStatus] = useState<CooldownStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [connectionStatus, setConnectionStatus] = useState<'online' | 'cached' | 'offline'>('online');
  const [interestCount, setInterestCount] = useState(0);
  const [loadingTimeout, setLoadingTimeout] = useState(false);
  const router = useRouter();

  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    setError('');
    setLoadingTimeout(false);

    try {
      // Load matches
      const matchesResponse = await apiFetchClient('/api/matches/me');
      if (!matchesResponse.ok) {
        if (matchesResponse.status === 401) {
          router.push('/');
          return;
        }
        if (matchesResponse.status === 403) {
          const errorData = await matchesResponse.json();
          if (errorData.code === 'account_suspended') {
            router.push('/suspended');
            return;
          }
        }
        throw new Error('Failed to load matches');
      }
      const matchesData = await matchesResponse.json();
      setMatches(matchesData.matches || []);

      // TODO: Replace with actual cooldown API when available
      setCooldownStatus({ inCooldown: false });
      
      const currentInterests = (matchesData.matches || []).filter((match: any) => match.decision === 'interested').length;
      setInterestCount(currentInterests);

      setConnectionStatus('online');
    } catch (error: unknown) {
      setError("We couldn't load your dashboard. Please try again.");
      setConnectionStatus('offline');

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
      try {
        const authResponse = await apiFetchClient('/api/me');
        if (!authResponse.ok) {
          router.push('/');
          return;
        }
        await loadDashboardData();
      } catch {
        router.push('/');
      }
    };

    checkAuthAndLoad().finally(() => {
      clearTimeout(timeoutId);
    });

    return () => clearTimeout(timeoutId);
  }, [loadDashboardData, router]);

  const handleMatchDecision = async (matchId: string, decision: DecisionType, notes?: string) => {
    try {
      const response = await apiFetchClient(`/api/matches/${matchId}/decision`, {
        method: 'POST',
        body: { decision, notes },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to save decision');
      }

      // Update local state
      setMatches(prev => prev.filter(match => match.id !== matchId));

      if (decision === DecisionType.INTERESTED) {
        setInterestCount(prev => prev + 1);
      }

    } catch (error) {
      setError(error instanceof Error ? error.message : "We couldn't save your decision. Please try again.");
    }
  };

  if (isLoading) {
    return (
      <AppShell showFooter={false} variant="centered">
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
      </AppShell>
    );
  }

  return (
    <ErrorBoundary>
      <IslamicBackground pattern="arabesque" className="min-h-screen">
        <AppShell variant="wide">
          {/* Islamic Greeting */}
          <InViewAnimation animation="fadeIn" className="mb-8">
            <IslamicGreeting username="Believer" />
          </InViewAnimation>

          {/* Prayer Time and Quote Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            <InViewAnimation animation="slideRight" delay={200}>
              <PrayerTimes />
            </InViewAnimation>
            <div className="lg:col-span-2">
              <InViewAnimation animation="slideLeft" delay={400}>
                <IslamicQuote variant="minimal" />
              </InViewAnimation>
            </div>
          </div>

          {/* Connection Status Banner */}
          {connectionStatus !== 'online' && (
            <div className={`rounded-lg px-4 py-3 mb-6 flex items-center space-x-3 ${
              connectionStatus === 'offline' 
                ? 'bg-red-50 border border-red-200 text-red-700'
                : 'bg-yellow-50 border border-yellow-200 text-yellow-800'
            }`}>
              <div className={`w-2 h-2 rounded-full ${
                connectionStatus === 'offline' ? 'bg-red-500' : 'bg-yellow-500'
              }`}></div>
              <div className="flex-1">
                <p className="font-medium">
                  {connectionStatus === 'offline'
                    ? 'Connection issues detected'
                    : 'Showing cached data'
                  }
                </p>
                <p className="text-sm opacity-90">
                  {connectionStatus === 'offline'
                    ? 'We\'re showing you default information. Please check your internet connection and try refreshing.'
                    : 'Your data may not be completely up to date. We\'ll refresh it automatically when connection improves.'
                  }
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

        {/* Cooldown Banner */}
        {cooldownStatus?.inCooldown && (
          <CooldownBanner cooldownStatus={cooldownStatus} />
        )}

        {/* Dashboard Stats */}
        <StaggeredAnimation 
          delay={150} 
          animation="slideUp"
          className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8"
        >
          {[
            <StatCard
              key="matches"
              icon={<Heart className="h-6 w-6 text-emerald-600" />}
              value={matches.length}
              label="Pending Matches"
              trend={matches.length > 0 ? 'up' : 'neutral'}
              className="hover-lift"
            />,
            <StatCard
              key="interests"
              icon={<Users className="h-6 w-6 text-blue-600" />}
              value={`${interestCount}/2`}
              label="Interests Shown"
              trend={interestCount > 0 ? 'up' : 'neutral'}
              className="hover-lift"
            />,
            <StatCard
              key="status"
              icon={<Clock className="h-6 w-6 text-purple-600" />}
              value={cooldownStatus?.inCooldown ? 'In Cooldown' : 'Active'}
              label="Current Status"
              trend="neutral"
              className="hover-lift"
            />
          ]}
        </StaggeredAnimation>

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
              className="btn-outline text-sm"
            >
              Refresh
            </button>
          </div>

          {matches.length === 0 ? (
            <EmptyState
              title="No pending matches"
              description={
                cooldownStatus?.inCooldown
                  ? "You're in your reflection period. New matches will arrive after the cooldown ends."
                  : "New matches will be generated during the next weekly cycle. Please check back soon!"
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

        {/* Quick Actions */}
        <InViewAnimation animation="fadeIn" delay={600}>
          <IslamicCard variant="gradient" pattern="geometric" className="mb-8">
            <h3 className="text-xl font-heading text-gray-900 mb-6 text-center">
              Your Journey Continues
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <IslamicCard 
                variant="bordered" 
                hoverable 
                onClick={() => router.push('/profile/edit')}
                className="cursor-pointer group"
              >
                <div className="flex items-center gap-4">
                  <div className="bg-emerald-100 p-3 rounded-xl group-hover:bg-emerald-200 transition-colors">
                    <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900">Refine Profile</h4>
                    <p className="text-sm text-gray-600">Update your preferences</p>
                  </div>
                </div>
              </IslamicCard>

              <IslamicCard 
                variant="bordered" 
                hoverable 
                onClick={() => router.push('/matches/history')}
                className="cursor-pointer group"
              >
                <div className="flex items-center gap-4">
                  <div className="bg-blue-100 p-3 rounded-xl group-hover:bg-blue-200 transition-colors">
                    <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900">Match History</h4>
                    <p className="text-sm text-gray-600">Review your journey</p>
                  </div>
                </div>
              </IslamicCard>
            </div>
          </IslamicCard>
        </InViewAnimation>
        </AppShell>
      </IslamicBackground>
    </ErrorBoundary>
  );
}
