'use client';

import { CooldownStatus } from '@/types';
import { Clock, Calendar } from 'lucide-react';

interface CooldownBannerProps {
  cooldownStatus: CooldownStatus;
}

export function CooldownBanner({ cooldownStatus }: CooldownBannerProps) {
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getDaysRemaining = (nextMatchDate: string) => {
    const now = new Date();
    const next = new Date(nextMatchDate);
    const diffTime = next.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  if (!cooldownStatus.inCooldown) return null;

  const daysRemaining = cooldownStatus.nextMatchDate
    ? getDaysRemaining(cooldownStatus.nextMatchDate)
    : 0;

  return (
    <div className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-xl p-6 mb-8">
      <div className="flex items-start space-x-4">
        <div className="bg-blue-100 p-3 rounded-full">
          <Clock className="h-6 w-6 text-blue-600" />
        </div>

        <div className="flex-1">
          <h3 className="text-lg font-semibold text-blue-900 mb-2">
            Reflection Period Active
          </h3>
          <p className="text-blue-700 mb-4">
            You're currently in your 7-day reflection period. This time allows you to thoughtfully
            consider your recent matches and decisions before receiving new ones.
          </p>

          <div className="grid md:grid-cols-2 gap-4">
            {cooldownStatus.nextMatchDate && (
              <div className="bg-white/60 rounded-lg p-4">
                <div className="flex items-center space-x-2 mb-2">
                  <Calendar className="h-4 w-4 text-blue-600" />
                  <span className="font-medium text-blue-900">Next Matches</span>
                </div>
                <p className="text-blue-700 text-sm">
                  {formatDate(cooldownStatus.nextMatchDate)}
                </p>
                <p className="text-blue-600 text-xs mt-1">
                  {daysRemaining} {daysRemaining === 1 ? 'day' : 'days'} remaining
                </p>
              </div>
            )}

            {cooldownStatus.lastMatchDate && (
              <div className="bg-white/60 rounded-lg p-4">
                <div className="flex items-center space-x-2 mb-2">
                  <Clock className="h-4 w-4 text-blue-600" />
                  <span className="font-medium text-blue-900">Last Matches</span>
                </div>
                <p className="text-blue-700 text-sm">
                  {formatDate(cooldownStatus.lastMatchDate)}
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 bg-blue-100 rounded-lg p-3">
            <p className="text-blue-800 text-sm">
              💡 <strong>Use this time wisely:</strong> Reflect on your preferences,
              make du'a for guidance, and prepare your heart for the next round of matches.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
