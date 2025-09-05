'use client';

import { CooldownStatus } from '@/types';
import { Clock, Calendar } from 'lucide-react';
import { useMemo, useCallback } from 'react';

interface CooldownBannerProps {
  cooldownStatus: CooldownStatus;
}

/**
 * Cooldown banner component that displays reflection period information
 * Shows when user is in cooldown with next match date and helpful guidance
 */
export function CooldownBanner({ cooldownStatus }: CooldownBannerProps) {
  /**
   * Formats date string to a user-friendly format
   * Uses locale-specific formatting for better accessibility
   */
  const formatDate = useCallback((dateString: string) => {
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch {
      return 'Invalid date';
    }
  }, []);

  /**
   * Calculates days remaining until next match date
   * Returns 0 if date is invalid or in the past
   */
  const getDaysRemaining = useCallback((nextMatchDate: string) => {
    try {
      const now = new Date();
      const next = new Date(nextMatchDate);
      const diffTime = next.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return Math.max(0, diffDays); // Ensure non-negative
    } catch {
      return 0;
    }
  }, []);

  // Memoize computed values for performance
  const { daysRemaining, formattedNextDate, formattedLastDate } = useMemo(() => {
    const daysRemaining = cooldownStatus.nextMatchDate
      ? getDaysRemaining(cooldownStatus.nextMatchDate)
      : 0;
    const formattedNextDate = cooldownStatus.nextMatchDate
      ? formatDate(cooldownStatus.nextMatchDate)
      : null;
    const formattedLastDate = cooldownStatus.lastMatchDate
      ? formatDate(cooldownStatus.lastMatchDate)
      : null;
    
    return { daysRemaining, formattedNextDate, formattedLastDate };
  }, [cooldownStatus.nextMatchDate, cooldownStatus.lastMatchDate, getDaysRemaining, formatDate]);

  // Don't render if not in cooldown
  if (!cooldownStatus.inCooldown) return null;

  return (
    <div 
      className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-xl p-6 mb-8"
      role="region"
      aria-labelledby="cooldown-heading"
      aria-live="polite"
    >
      <div className="flex items-start space-x-4">
        <div className="bg-blue-100 p-3 rounded-full" aria-hidden="true">
          <Clock className="h-6 w-6 text-blue-600" />
        </div>

        <div className="flex-1">
          <h3 
            id="cooldown-heading"
            className="text-lg font-semibold text-blue-900 mb-2"
            role="heading"
            aria-level={2}
          >
            🕐 Reflection Period Active
          </h3>
          <p className="text-blue-700 mb-4">
            You're currently in your 7-day reflection period. This time allows you to thoughtfully
            consider your recent matches and decisions before receiving new ones.
          </p>

          <div className="grid md:grid-cols-2 gap-4" role="group" aria-label="Match timing information">
            {cooldownStatus.nextMatchDate && formattedNextDate && (
              <div 
                className="bg-white/60 rounded-lg p-4"
                role="group"
                aria-labelledby="next-matches-heading"
              >
                <div className="flex items-center space-x-2 mb-2">
                  <Calendar className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  <span 
                    id="next-matches-heading"
                    className="font-medium text-blue-900"
                    role="heading"
                    aria-level={3}
                  >
                    Next Matches
                  </span>
                </div>
                <p className="text-blue-700 text-sm" aria-label={`Next matches available on ${formattedNextDate}`}>
                  {formattedNextDate}
                </p>
                <p 
                  className="text-blue-600 text-xs mt-1"
                  aria-label={`${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'} remaining until next matches`}
                >
                  ⏳ {daysRemaining} {daysRemaining === 1 ? 'day' : 'days'} remaining
                </p>
              </div>
            )}

            {cooldownStatus.lastMatchDate && formattedLastDate && (
              <div 
                className="bg-white/60 rounded-lg p-4"
                role="group"
                aria-labelledby="last-matches-heading"
              >
                <div className="flex items-center space-x-2 mb-2">
                  <Clock className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  <span 
                    id="last-matches-heading"
                    className="font-medium text-blue-900"
                    role="heading"
                    aria-level={3}
                  >
                    Last Matches
                  </span>
                </div>
                <p className="text-blue-700 text-sm" aria-label={`Last matches were on ${formattedLastDate}`}>
                  {formattedLastDate}
                </p>
              </div>
            )}
          </div>

          <div 
            className="mt-4 bg-blue-100 rounded-lg p-3"
            role="complementary"
            aria-labelledby="guidance-heading"
          >
            <p className="text-blue-800 text-sm">
              <span id="guidance-heading" className="sr-only">Guidance during reflection period:</span>
              💡 <strong>Use this time wisely:</strong> Reflect on your preferences,
              make du'a for guidance, and prepare your heart for the next round of matches.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
