'use client';

import { Heart, Compass, Clock, Sparkles, RefreshCw } from 'lucide-react';

interface MatchesEmptyProps {
  userFirstName: string;
}

export function MatchesEmpty({ userFirstName }: MatchesEmptyProps) {
  const encouragingMessages = [
    "Your perfect match is being prepared by Allah's divine timing",
    "Great things take time, and your match will be worth the wait",
    "Allah knows what's best for you, trust in His plan",
    "Your soulmate is out there, and this journey will lead you to them"
  ];

  const getRandomMessage = () => {
    const index = userFirstName.length % encouragingMessages.length;
    // Safe array access to prevent object injection
    return (index >= 0 && index < encouragingMessages.length)
      ? encouragingMessages[index]
      : encouragingMessages[0];
  };

  return (
    <div className="min-h-screen islamic-pattern flex items-center justify-center">
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <div className="text-center">
          {/* Animated Icon */}
          <div className="mb-8 relative">
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-32 h-32 bg-gradient-to-r from-emerald-100 to-gold-100 rounded-full animate-pulse"></div>
            </div>
            <div className="relative z-10 flex items-center justify-center h-32">
              <Compass className="h-16 w-16 text-emerald-600 animate-float" />
            </div>
          </div>

          {/* Main Message */}
          <div className="mb-8">
            <h1 className="text-4xl md:text-5xl font-bold text-gradient mb-4">
              Assalamu Alaikum, {userFirstName}! 🌙
            </h1>
            <h2 className="text-2xl font-semibold text-sage-700 mb-4">
              Your Matches Are Being Prepared
            </h2>
            <p className="text-lg text-sage-600 leading-relaxed">
              {getRandomMessage()}
            </p>
          </div>

          {/* Decorative Divider */}
          <div className="flex justify-center items-center space-x-2 mb-8">
            <div className="w-12 h-0.5 bg-gradient-to-r from-transparent to-emerald-300"></div>
            <Sparkles className="h-6 w-6 text-gold-500 animate-pulse" />
            <div className="w-12 h-0.5 bg-gradient-to-r from-emerald-300 to-gold-300"></div>
            <Heart className="h-5 w-5 text-emerald-500" />
            <div className="w-12 h-0.5 bg-gradient-to-r from-gold-300 to-emerald-300"></div>
            <Sparkles className="h-6 w-6 text-gold-500 animate-pulse" />
            <div className="w-12 h-0.5 bg-gradient-to-r from-emerald-300 to-transparent"></div>
          </div>

          {/* Information Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <div className="card bg-gradient-to-br from-emerald-50 to-white border-emerald-100">
              <div className="flex items-center space-x-3 mb-4">
                <div className="bg-emerald-100 p-2 rounded-lg">
                  <Clock className="h-5 w-5 text-emerald-600" />
                </div>
                <h3 className="font-semibold text-emerald-800">Quality Takes Time</h3>
              </div>
              <p className="text-emerald-700 text-sm leading-relaxed">
                We carefully review and match profiles to ensure the highest quality connections.
                Your matches will be worth the wait, In Sha Allah.
              </p>
            </div>

            <div className="card bg-gradient-to-br from-gold-50 to-white border-gold-100">
              <div className="flex items-center space-x-3 mb-4">
                <div className="bg-gold-100 p-2 rounded-lg">
                  <Heart className="h-5 w-5 text-gold-600" />
                </div>
                <h3 className="font-semibold text-gold-800">Make Dua</h3>
              </div>
              <p className="text-gold-700 text-sm leading-relaxed">
                While you wait, remember to make dua and seek Allah's guidance.
                He has already written your perfect match in your destiny.
              </p>
            </div>
          </div>

          {/* Encouraging Quote */}
          <div className="card bg-gradient-to-r from-green-50 to-emerald-50 border-sage-200 max-w-lg mx-auto">
            <div className="text-center">
              <div className="text-3xl mb-4">🤲</div>
              <blockquote className="text-sage-700 italic mb-3 leading-relaxed">
                "And whoever relies upon Allah - then He is sufficient for him.
                Indeed, Allah will accomplish His purpose."
              </blockquote>
              <cite className="text-sage-600 text-sm font-medium">
                - Quran 65:3
              </cite>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={() => window.location.reload()}
              className="btn-primary flex items-center space-x-2"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Check for Updates</span>
            </button>

            <button
              onClick={() => window.history.back()}
              className="btn-outline"
            >
              Return to Dashboard
            </button>
          </div>

          {/* Footer Message */}
          <div className="mt-12">
            <p className="text-sage-500 text-sm">
              New matches are typically available within 24-48 hours.
              We'll notify you as soon as they're ready!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
