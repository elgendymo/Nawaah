'use client';

import { useState, useEffect } from 'react';
import { Match, DecisionType } from '@/types';
import { MatchCard } from '../MatchCard';
import { MatchesHeader } from './MatchesHeader';
import { MatchesEmpty } from './MatchesEmpty';
import { TopMatchHighlight } from './TopMatchHighlight';
import { Heart, Sparkles, Users } from 'lucide-react';

interface MatchesDashboardProps {
  matches: Match[];
  onDecision: (matchId: string, decision: DecisionType, notes?: string) => void;
  canShowInterest: boolean;
  isLoading?: boolean;
  userFirstName?: string;
}

export function MatchesDashboard({
  matches,
  onDecision,
  canShowInterest,
  isLoading = false,
  userFirstName = "Friend"
}: MatchesDashboardProps) {
  const [animateCards, setAnimateCards] = useState(false);

  useEffect(() => {
    // Trigger card animations after component mounts
    const timer = setTimeout(() => setAnimateCards(true), 100);
    return () => clearTimeout(timer);
  }, []);

  const sortedMatches = matches.sort((a, b) => a.compatibilityScore - b.compatibilityScore);
  const topMatch = sortedMatches[0];
  const remainingMatches = sortedMatches.slice(1);

  if (isLoading) {
    return (
      <div className="min-h-screen islamic-pattern">
        <div className="container mx-auto px-4 py-8">
          <div className="text-center py-20">
            <div className="animate-pulse">
              <Sparkles className="h-12 w-12 text-emerald-500 mx-auto mb-4 animate-float" />
              <h2 className="text-2xl font-semibold text-sage-700 mb-2">
                Finding Your Perfect Matches...
              </h2>
              <p className="text-sage-500">
                Please wait while we prepare your potential connections
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (matches.length === 0) {
    return <MatchesEmpty userFirstName={userFirstName} />;
  }

  return (
    <div className="min-h-screen islamic-pattern">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        {/* Header with welcome message */}
        <MatchesHeader
          userFirstName={userFirstName}
          totalMatches={matches.length}
          canShowInterest={canShowInterest}
        />

        {/* Top Match Highlight */}
        {topMatch && (
          <div className={`transition-all duration-700 ${animateCards ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
            <TopMatchHighlight
              match={topMatch}
              onDecision={onDecision}
              canShowInterest={canShowInterest}
            />
          </div>
        )}

        {/* Remaining Matches */}
        {remainingMatches.length > 0 && (
          <div className="mt-12">
            <div className="islamic-divider">
              <span className="islamic-divider-text">
                <Users className="h-4 w-4 inline mr-2" />
                Additional Matches
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-8">
              {remainingMatches.map((match, index) => (
                <div
                  key={match.id}
                  className={`transition-all duration-700 ${
                    animateCards 
                      ? 'opacity-100 translate-y-0' 
                      : 'opacity-0 translate-y-4'
                  }`}
                  style={{ transitionDelay: `${(index + 1) * 150}ms` }}
                >
                  <MatchCard
                    match={match}
                    onDecision={onDecision}
                    canShowInterest={canShowInterest}
                    matchNumber={index + 2}
                    variant="compact"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Islamic blessing footer */}
        <div className="mt-16 text-center">
          <div className="inline-flex items-center space-x-2 text-emerald-600 text-sm font-medium bg-emerald-50 px-4 py-2 rounded-full">
            <Heart className="h-4 w-4" />
            <span>May Allah bless your journey to finding your perfect match</span>
            <Heart className="h-4 w-4" />
          </div>
        </div>
      </div>
    </div>
  );
}
