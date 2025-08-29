'use client';

import { useState } from 'react';
import { Match, DecisionType } from '@/types';
import {
  Star,
  MapPin,
  GraduationCap,
  Heart,
  X,
  Sparkles,
  Crown,
  CheckCircle
} from 'lucide-react';

interface TopMatchHighlightProps {
  match: Match;
  onDecision: (matchId: string, decision: DecisionType, notes?: string) => void;
  canShowInterest: boolean;
}

export function TopMatchHighlight({ match, onDecision, canShowInterest }: TopMatchHighlightProps) {
  const [showDecisionForm, setShowDecisionForm] = useState(false);
  const [selectedDecision, setSelectedDecision] = useState<DecisionType | null>(null);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const formatName = (firstName: string, lastName?: string) => {
    if (!lastName) return firstName;
    return `${firstName} ${lastName.charAt(0)}.`;
  };

  const getCompatibilityPercentage = () => {
    return Math.round((1 - match.compatibilityScore / 10) * 100);
  };

  const getEducationLabel = (level: string) => {
    const labels: Record<string, string> = {
      HIGH_SCHOOL: 'High School',
      BACHELORS: "Bachelor's Degree",
      MASTERS: "Master's Degree",
      PHD: 'PhD',
      VOCATIONAL: 'Vocational Training',
      OTHER: 'Other'
    };
    // Safe property access to prevent object injection
    const validLevels = ['HIGH_SCHOOL', 'BACHELORS', 'MASTERS', 'PHD', 'VOCATIONAL', 'OTHER'];
    return validLevels.includes(level) ? labels[level] : level;
  };

  const handleDecisionClick = (decision: DecisionType) => {
    if (decision === DecisionType.INTERESTED && !canShowInterest) {
      return;
    }
    setSelectedDecision(decision);
    setShowDecisionForm(true);
  };

  const handleSubmitDecision = async () => {
    if (!selectedDecision) return;

    setIsSubmitting(true);
    try {
        onDecision(match.id, selectedDecision, notes);
      setShowDecisionForm(false);
    } catch (error) {
      // Error handled by parent
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative">
      {/* Top Match Badge */}
      <div className="absolute -top-4 left-1/2 transform -translate-x-1/2 z-10">
        <div className="bg-gradient-to-r from-gold-500 to-gold-600 text-white px-6 py-2 rounded-full shadow-lg flex items-center space-x-2">
          <Crown className="h-4 w-4" />
          <span className="font-semibold text-sm">Top Match</span>
          <Crown className="h-4 w-4" />
        </div>
      </div>

      <div className="card relative overflow-hidden border-2 border-gold-200 bg-gradient-to-br from-white via-emerald-50/30 to-gold-50/30">
        {/* Decorative Background Elements */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-emerald-100/50 to-transparent rounded-full -translate-y-16 translate-x-16"></div>
        <div className="absolute bottom-0 left-0 w-24 h-24 bg-gradient-to-tr from-gold-100/50 to-transparent rounded-full translate-y-12 -translate-x-12"></div>

        <div className="relative z-10">
          {/* Header with Name and Score */}
          <div className="flex items-center justify-between mb-8 pt-4">
            <div className="flex items-center space-x-4">
              <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 text-white w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg">
                <span className="text-2xl font-bold">1</span>
              </div>
              <div>
                <h2 className="text-3xl font-bold text-sage-900 mb-1">
                  {formatName(match.candidate.firstName)}
                </h2>
                <div className="flex items-center space-x-4 text-sage-600">
                  <span className="flex items-center space-x-1">
                    <span className="font-medium">Age {match.candidate.age}</span>
                  </span>
                  <span className="flex items-center space-x-1">
                    <MapPin className="h-4 w-4" />
                    <span>{match.candidate.city}</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="text-right">
              <div className="bg-gradient-to-r from-emerald-500 to-gold-500 text-white px-4 py-2 rounded-xl shadow-lg mb-2">
                <div className="flex items-center space-x-2">
                  <Star className="h-5 w-5 fill-current" />
                  <span className="text-xl font-bold">{getCompatibilityPercentage()}%</span>
                </div>
              </div>
              <p className="text-xs text-sage-500 font-medium">Compatibility</p>
            </div>
          </div>

          {/* Profile Information */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            {/* Left Column */}
            <div className="space-y-6">
              {/* Education */}
              <div className="flex items-center space-x-3">
                <div className="bg-emerald-100 p-2 rounded-lg">
                  <GraduationCap className="h-5 w-5 text-emerald-600" />
                </div>
                <span className="text-sage-700 font-medium">
                  {getEducationLabel(match.candidate.educationLevel)}
                </span>
              </div>

              {/* Bio Preview */}
              {match.candidate.bio && (
                <div className="bg-green-50 rounded-xl p-4 border border-sage-100">
                  <h4 className="font-semibold text-sage-800 mb-2 flex items-center space-x-2">
                    <Sparkles className="h-4 w-4 text-gold-500" />
                    <span>About</span>
                  </h4>
                  <p className="text-sage-700 text-sm leading-relaxed line-clamp-3">
                    {match.candidate.bio}
                  </p>
                </div>
              )}
            </div>

            {/* Right Column - Values */}
            <div className="bg-emerald-50 rounded-xl p-5 border border-emerald-100">
              <h4 className="font-semibold text-emerald-800 mb-4 flex items-center space-x-2">
                <CheckCircle className="h-4 w-4 text-emerald-600" />
                <span>Shared Values</span>
              </h4>
              <div className="space-y-3">
                {Object.entries(match.candidate.values).map(([key, rank]) => (
                  <div key={key} className="flex justify-between items-center">
                    <span className="text-sage-600 text-sm capitalize">
                      {key === 'financialStability' ? 'Financial Stability' :
                       key === 'deen' ? 'Deen (Faith)' : key}:
                    </span>
                    <div className="flex items-center space-x-2">
                      <span className="text-emerald-700 font-medium text-sm">#{rank}</span>
                      <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Decision Section */}
          {showDecisionForm ? (
            <div className="bg-green-50 rounded-xl p-6 border border-sage-200">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-semibold text-sage-800">
                  {selectedDecision === DecisionType.INTERESTED ? 'Express Interest' :
                   selectedDecision === DecisionType.MAYBE ? 'Mark as Maybe' : 'Decline Match'}
                </h4>
                <button
                  onClick={() => setShowDecisionForm(false)}
                  className="text-sage-400 hover:text-sage-600 transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-sage-700 mb-2">
                  Notes (Optional)
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  className="input-field resize-none"
                  placeholder={
                    selectedDecision === DecisionType.INTERESTED
                      ? "What draws you to this match?"
                      : "Any thoughts about this profile?"
                  }
                />
              </div>

              <div className="flex space-x-3">
                <button
                  onClick={handleSubmitDecision}
                  disabled={isSubmitting}
                  className={`flex-1 py-3 px-6 rounded-xl font-semibold transition-all duration-200 disabled:opacity-50 ${
                    selectedDecision === DecisionType.INTERESTED
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg'
                      : selectedDecision === DecisionType.MAYBE
                      ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg'
                      : 'bg-sage-600 hover:bg-sage-700 text-white shadow-lg'
                  }`}
                >
                  {isSubmitting ? 'Submitting...' : 'Confirm Decision'}
                </button>
                <button
                  onClick={() => setShowDecisionForm(false)}
                  className="btn-outline"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={() => handleDecisionClick(DecisionType.INTERESTED)}
                disabled={!canShowInterest}
                className={`flex-1 py-4 px-6 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center space-x-2 ${
                  canShowInterest
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg hover:shadow-xl'
                    : 'bg-sage-300 text-sage-500 cursor-not-allowed'
                }`}
              >
                <Heart className="h-5 w-5" />
                <span>Express Interest</span>
              </button>

              <button
                onClick={() => handleDecisionClick(DecisionType.MAYBE)}
                className="flex-1 py-4 px-6 rounded-xl font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-all duration-200 shadow-lg hover:shadow-xl"
              >
                Maybe Later
              </button>

              <button
                onClick={() => handleDecisionClick(DecisionType.DECLINED)}
                className="flex-1 py-4 px-6 rounded-xl font-semibold bg-sage-600 hover:bg-sage-700 text-white transition-all duration-200 shadow-lg hover:shadow-xl"
              >
                Not a Match
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
