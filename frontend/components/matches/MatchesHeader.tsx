'use client';

import { Heart, Sparkles, Info, AlertCircle } from 'lucide-react';

interface MatchesHeaderProps {
  userFirstName: string;
  totalMatches: number;
  canShowInterest: boolean;
}

export function MatchesHeader({ userFirstName, totalMatches, canShowInterest }: MatchesHeaderProps) {
  const getWelcomeMessage = () => {
    const messages = [
      `Assalamu Alaikum ${userFirstName}! 🌟`,
      `Welcome back, ${userFirstName}! ✨`,
      `May Allah bless your search, ${userFirstName}! 🤲`,
      `Peace be upon you, ${userFirstName}! 🌙`
    ];

    // Use a simple hash of the name to get consistent but varied messages
    const messageIndex = userFirstName.length % messages.length;
    // Safe array access to prevent object injection
    return (messageIndex >= 0 && messageIndex < messages.length)
      ? messages[messageIndex]
      : messages[0];
  };

  const getSubMessage = () => {
    if (totalMatches === 1) {
      return "We've found a wonderful potential match for you";
    } else if (totalMatches <= 3) {
      return `We've carefully selected ${totalMatches} potential matches for you`;
    } else {
      return `We've found ${totalMatches} beautiful connections waiting for you`;
    }
  };

  return (
    <div className="text-center mb-12">
      {/* Main Welcome Message */}
      <div className="mb-6">
        <h1 className="text-4xl md:text-5xl font-bold text-gradient mb-4 leading-tight">
          {getWelcomeMessage()}
        </h1>
        <p className="text-xl text-sage-600 font-medium">
          {getSubMessage()}
        </p>
      </div>

      {/* Decorative Islamic Pattern */}
      <div className="flex justify-center items-center space-x-2 mb-6">
        <div className="w-8 h-0.5 bg-gradient-to-r from-transparent to-emerald-300"></div>
        <Sparkles className="h-6 w-6 text-gold-500 animate-pulse" />
        <div className="w-8 h-0.5 bg-gradient-to-r from-emerald-300 to-gold-300"></div>
        <Heart className="h-5 w-5 text-emerald-500" />
        <div className="w-8 h-0.5 bg-gradient-to-r from-gold-300 to-emerald-300"></div>
        <Sparkles className="h-6 w-6 text-gold-500 animate-pulse" />
        <div className="w-8 h-0.5 bg-gradient-to-r from-emerald-300 to-transparent"></div>
      </div>

      {/* Interest Limit Notice */}
      {!canShowInterest && (
        <div className="max-w-md mx-auto mb-6">
          <div className="bg-gold-50 border border-gold-200 rounded-xl p-4 flex items-start space-x-3">
            <AlertCircle className="h-5 w-5 text-gold-600 mt-0.5 flex-shrink-0" />
            <div className="text-left">
              <p className="text-gold-800 font-medium text-sm">
                Interest Limit Reached
              </p>
              <p className="text-gold-700 text-xs mt-1">
                You can review these matches, but you've reached your daily limit for expressing interest.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Guidance Message */}
      <div className="max-w-2xl mx-auto">
        <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-6">
          <div className="flex items-start space-x-3">
            <Info className="h-5 w-5 text-emerald-600 mt-0.5 flex-shrink-0" />
            <div className="text-left">
              <h3 className="font-semibold text-emerald-800 mb-2">
                Take Your Time & Make Dua
              </h3>
              <p className="text-emerald-700 text-sm leading-relaxed">
                Each profile has been carefully selected based on your preferences and values.
                Take time to read through them thoughtfully, and remember to seek Allah's guidance
                in making your decisions. May this journey lead you to a blessed partnership, In Sha Allah.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
