'use client';

import { useState } from 'react';
import { Match, DecisionType } from '@/types';
import { MapPin, GraduationCap, Heart, X, Clock, Star } from 'lucide-react';

interface MatchCardProps {
  match: Match;
  onDecision: (matchId: string, decision: DecisionType, notes?: string) => void;
  canShowInterest: boolean;
  matchNumber: number;
}

export function MatchCard({ match, onDecision, canShowInterest, matchNumber }: MatchCardProps) {
  const [showDecisionForm, setShowDecisionForm] = useState(false);
  const [selectedDecision, setSelectedDecision] = useState<DecisionType | null>(null);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleDecisionClick = (decision: DecisionType) => {
    if (decision === DecisionType.INTERESTED && !canShowInterest) {
      return; // Prevent showing interest if limit reached
    }
    setSelectedDecision(decision);
    setShowDecisionForm(true);
  };

  const handleSubmitDecision = async () => {
    if (!selectedDecision) return;

    setIsSubmitting(true);
    try {
      await onDecision(match.id, selectedDecision, notes);
      setShowDecisionForm(false);
    } catch (error) {
      // Error is handled by parent component
    } finally {
      setIsSubmitting(false);
    }
  };

  const getValueLabel = (rank: number) => {
    const labels = ['Most Important', 'Very Important', 'Important', 'Somewhat Important', 'Least Important'];
    return labels[rank - 1] || '';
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
    return labels[level] || level;
  };

  return (
    <div className="card hover:shadow-lg transition-all duration-300">
      {/* Match Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <div className="bg-emerald-100 text-emerald-600 w-10 h-10 rounded-full flex items-center justify-center font-bold">
            {matchNumber}
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-900">{match.candidate.firstName}</h3>
            <div className="flex items-center space-x-4 text-sm text-gray-600">
              <span className="flex items-center space-x-1">
                <span>Age {match.candidate.age}</span>
              </span>
              <span className="flex items-center space-x-1">
                <MapPin className="h-3 w-3" />
                <span>{match.candidate.city}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="text-right">
          <div className="flex items-center space-x-1">
            <Star className="h-4 w-4 text-gold-500" />
            <span className="text-sm font-medium text-gray-600">
              {(100 - match.compatibilityScore * 10).toFixed(0)}% Match
            </span>
          </div>
          <p className="text-xs text-gray-500">Compatibility Score</p>
        </div>
      </div>

      {/* Candidate Information */}
      <div className="space-y-4 mb-6">
        {/* Education */}
        <div className="flex items-center space-x-3">
          <GraduationCap className="h-5 w-5 text-gray-400" />
          <span className="text-gray-700">{getEducationLabel(match.candidate.educationLevel)}</span>
        </div>

        {/* Bio */}
        {match.candidate.bio && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="font-medium text-gray-900 mb-2">About</h4>
            <p className="text-gray-700 text-sm">{match.candidate.bio}</p>
          </div>
        )}

        {/* Value Compatibility */}
        <div className="bg-emerald-50 rounded-lg p-4">
          <h4 className="font-medium text-gray-900 mb-3">Value Priorities</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Deen (Faith):</span>
              <span className="font-medium text-emerald-700">
                #{match.candidate.values.deen} - {getValueLabel(match.candidate.values.deen)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Family:</span>
              <span className="font-medium text-emerald-700">
                #{match.candidate.values.family} - {getValueLabel(match.candidate.values.family)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Career:</span>
              <span className="font-medium text-emerald-700">
                #{match.candidate.values.career} - {getValueLabel(match.candidate.values.career)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Financial Stability:</span>
              <span className="font-medium text-emerald-700">
                #{match.candidate.values.financialStability} - {getValueLabel(match.candidate.values.financialStability)}
              </span>
            </div>
            <div className="flex justify-between md:col-span-2">
              <span className="text-gray-600">Lifestyle:</span>
              <span className="font-medium text-emerald-700">
                #{match.candidate.values.lifestyle} - {getValueLabel(match.candidate.values.lifestyle)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Decision Form */}
      {showDecisionForm ? (
        <div className="bg-gray-50 rounded-lg p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-gray-900">
              {selectedDecision === DecisionType.INTERESTED ? 'Express Interest' :
               selectedDecision === DecisionType.MAYBE ? 'Mark as Maybe' : 'Decline Match'}
            </h4>
            <button
              onClick={() => setShowDecisionForm(false)}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="input-field resize-none"
              placeholder={
                selectedDecision === DecisionType.INTERESTED
                  ? "What interests you about this match?"
                  : "Any thoughts about this match?"
              }
            />
          </div>

          <div className="flex space-x-3">
            <button
              onClick={handleSubmitDecision}
              disabled={isSubmitting}
              className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors disabled:opacity-50 ${
                selectedDecision === DecisionType.INTERESTED
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : selectedDecision === DecisionType.MAYBE
                  ? 'bg-blue-600 hover:bg-blue-700 text-white'
                  : 'bg-gray-600 hover:bg-gray-700 text-white'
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
        /* Action Buttons */
        <div className="flex space-x-3">
          <button
            onClick={() => handleDecisionClick(DecisionType.INTERESTED)}
            disabled={!canShowInterest}
            className={`btn-primary flex-1 flex items-center justify-center space-x-2 ${
              !canShowInterest ? 'opacity-50 cursor-not-allowed' : ''
            }`}
            title={!canShowInterest ? 'You can only show interest in 2 matches per round' : ''}
          >
            <Heart className="h-4 w-4" />
            <span>Show Interest</span>
          </button>

          <button
            onClick={() => handleDecisionClick(DecisionType.MAYBE)}
            className="btn-outline flex-1 flex items-center justify-center space-x-2"
          >
            <Clock className="h-4 w-4" />
            <span>Maybe</span>
          </button>

          <button
            onClick={() => handleDecisionClick(DecisionType.DECLINED)}
            className="bg-gray-600 hover:bg-gray-700 text-white py-2 px-4 rounded-lg transition-colors flex items-center justify-center space-x-2"
          >
            <X className="h-4 w-4" />
            <span>Decline</span>
          </button>
        </div>
      )}
    </div>
  );
}
