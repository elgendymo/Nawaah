'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api';
import { Match, CooldownStatus, DecisionType } from '@/types';
import { DashboardHeader } from '@/components/DashboardHeader';
import { MatchCard } from '@/components/MatchCard';
import { CooldownBanner } from '@/components/CooldownBanner';
import { EmptyState } from '@/components/EmptyState';
import { Heart, Clock, Users } from 'lucide-react';

export default function DashboardPage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [cooldownStatus, setCooldownStatus] = useState<CooldownStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [interestCount, setInterestCount] = useState(0);
  const router = useRouter();

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    setIsLoading(true);
    try {
      const [matchesData, cooldownData] = await Promise.all([
        apiClient.getMatches(),
        apiClient.getCooldownStatus()
      ]);

      setMatches(matchesData);
      setCooldownStatus(cooldownData);

      // Count current interests
      const currentInterests = matchesData.filter(match =>
        // This would need to be tracked from match decisions
        false // Placeholder - would need backend support
      ).length;
      setInterestCount(currentInterests);

    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load dashboard');
    } finally {
      setIsLoading(false);
    }
  };

  const handleMatchDecision = async (matchId: string, decision: DecisionType, notes?: string) => {
    try {
      await apiClient.makeMatchDecision(matchId, { decision, notes });

      // Update local state
      setMatches(prev => prev.filter(match => match.id !== matchId));

      if (decision === DecisionType.INTERESTED) {
        setInterestCount(prev => prev + 1);
      }

      // Show success message or handle UI update

    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to record decision');
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-sage-50">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center min-h-96">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading your matches...</p>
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
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              onClick={() => router.push('/profile/edit')}
              className="btn-outline text-left p-4"
            >
              <div>
                <h4 className="font-medium text-gray-900">Edit Profile</h4>
                <p className="text-sm text-gray-600">Update your information or preferences</p>
              </div>
            </button>

            <button
              onClick={() => router.push('/matches/history')}
              className="btn-outline text-left p-4"
            >
              <div>
                <h4 className="font-medium text-gray-900">Match History</h4>
                <p className="text-sm text-gray-600">View your previous matches and decisions</p>
              </div>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
