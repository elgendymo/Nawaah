'use client';

import { useState } from 'react';
import { Match, DecisionType, MatchingReasons } from '@/types';
import { MapPin, GraduationCap, Heart, X, Star, Sparkles, Info, CheckCircle, AlertTriangle } from 'lucide-react';

interface MatchCardProps {
  match: Match;
  onDecision: (matchId: string, decision: DecisionType, notes?: string) => void;
  canShowInterest: boolean;
  matchNumber: number;
  variant?: 'default' | 'compact';
}

export function MatchCard({ match, onDecision, canShowInterest, matchNumber, variant = 'default' }: MatchCardProps) {
  const [showDecisionForm, setShowDecisionForm] = useState(false);
  const [selectedDecision, setSelectedDecision] = useState<DecisionType | null>(null);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const formatName = (firstName: string, lastName?: string) => {
    if (!lastName) return firstName;
    return `${firstName} ${lastName.charAt(0)}.`;
  };

  const getCompatibilityPercentage = () => {
    // Use compatibilityScorePct if available, otherwise calculate from compatibilityScore
    if (match.compatibilityScorePct !== undefined) {
      return Math.round(match.compatibilityScorePct);
    }
    return Math.round((1 - match.compatibilityScore / 10) * 100);
  };

  const parseMatchingReasons = (): MatchingReasons | null => {
    if (!match.reasons) return null;
    
    if (typeof match.reasons === 'string') {
      try {
        return JSON.parse(match.reasons) as MatchingReasons;
      } catch {
        return null;
      }
    }
    
    return match.reasons as MatchingReasons;
  };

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
    // Safe property access to prevent object injection
    const validLevels = ['HIGH_SCHOOL', 'BACHELORS', 'MASTERS', 'PHD', 'VOCATIONAL', 'OTHER'];
    return validLevels.includes(level) ? labels[level] : level;
  };

  if (variant === 'compact') {
    return (
      <div className="card hover:shadow-lg transition-all duration-300 bg-gradient-to-br from-white to-green-50/30">
        {/* Compact Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="bg-emerald-100 text-emerald-600 w-10 h-10 rounded-xl flex items-center justify-center font-bold">
              {matchNumber}
            </div>
            <div>
              <h3 className="text-lg font-bold text-sage-900">
                {formatName(match.candidate.firstName)}
              </h3>
              <div className="flex items-center space-x-3 text-sm text-sage-600">
                <span>Age {match.candidate.age}</span>
                <span className="flex items-center space-x-1">
                  <MapPin className="h-3 w-3" />
                  <span>{match.candidate.city}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="bg-gradient-to-r from-emerald-500 to-gold-500 text-white px-3 py-1 rounded-lg shadow">
              <div className="flex items-center space-x-1">
                <Star className="h-3 w-3 fill-current" />
                <span className="text-sm font-bold">{getCompatibilityPercentage()}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Compact Info */}
        <div className="space-y-3 mb-4">
          <div className="flex items-center space-x-2">
            <GraduationCap className="h-4 w-4 text-emerald-600" />
            <span className="text-sage-700 text-sm">{getEducationLabel(match.candidate.educationLevel)}</span>
          </div>

          {match.candidate.bio && (
            <div className="bg-green-50 rounded-lg p-3 border border-sage-100">
              <p className="text-sage-700 text-xs line-clamp-2 leading-relaxed">
                {match.candidate.bio}
              </p>
            </div>
          )}

          {/* Compact Compatibility Insights */}
          {parseMatchingReasons() && (
            <div className="bg-blue-50 rounded-lg p-3 border border-blue-100">
              <h5 className="font-medium text-blue-800 mb-2 flex items-center space-x-1 text-xs">
                <Info className="h-3 w-3" />
                <span>Match Insights</span>
              </h5>
              {(() => {
                const reasons = parseMatchingReasons();
                if (!reasons) return null;
                
                return (
                  <div className="space-y-2">
                    {reasons.summary && (
                      <p className="text-blue-700 text-xs line-clamp-2">{reasons.summary}</p>
                    )}
                    {reasons.strengths && reasons.strengths.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {reasons.strengths.slice(0, 2).map((strength, index) => (
                          <span key={index} className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-green-100 text-green-700">
                            <CheckCircle className="h-2 w-2 mr-1" />
                            {strength.length > 20 ? strength.substring(0, 20) + '...' : strength}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* Compact Decision Section */}
        {showDecisionForm ? (
          <div className="bg-green-50 rounded-lg p-3 space-y-3 border border-sage-200">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-sage-800 text-sm">
                {selectedDecision === DecisionType.INTERESTED ? 'Express Interest' :
                 selectedDecision === DecisionType.MAYBE ? 'Mark as Maybe' : 'Decline Match'}
              </h4>
              <button
                onClick={() => setShowDecisionForm(false)}
                className="text-sage-400 hover:text-sage-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="input-field resize-none text-sm"
              placeholder="Optional notes..."
            />

            <div className="flex space-x-2">
              <button
                onClick={handleSubmitDecision}
                disabled={isSubmitting}
                className={`flex-1 py-2 px-3 rounded-lg font-medium text-sm transition-colors disabled:opacity-50 ${
                  selectedDecision === DecisionType.INTERESTED
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : selectedDecision === DecisionType.MAYBE
                    ? 'bg-blue-600 hover:bg-blue-700 text-white'
                    : 'bg-sage-600 hover:bg-sage-700 text-white'
                }`}
              >
                {isSubmitting ? 'Submitting...' : 'Confirm'}
              </button>
              <button
                onClick={() => setShowDecisionForm(false)}
                className="px-3 py-2 rounded-lg border border-sage-300 text-sage-600 hover:bg-green-50 text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={() => handleDecisionClick(DecisionType.INTERESTED)}
              disabled={!canShowInterest}
              className={`flex-1 py-2 px-3 rounded-lg font-medium text-sm transition-all duration-200 flex items-center justify-center space-x-1 ${
                canShowInterest
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow'
                  : 'bg-sage-300 text-sage-500 cursor-not-allowed'
              }`}
            >
              <Heart className="h-3 w-3" />
              <span>Interest</span>
            </button>

            <button
              onClick={() => handleDecisionClick(DecisionType.MAYBE)}
              className="flex-1 py-2 px-3 rounded-lg font-medium text-sm bg-blue-600 hover:bg-blue-700 text-white transition-all duration-200 shadow"
            >
              Maybe
            </button>

            <button
              onClick={() => handleDecisionClick(DecisionType.DECLINED)}
              className="flex-1 py-2 px-3 rounded-lg font-medium text-sm bg-sage-600 hover:bg-sage-700 text-white transition-all duration-200 shadow"
            >
              Pass
            </button>
          </div>
        )}
      </div>
    );
  }

  // Default variant (existing full-size card with improvements)
  return (
    <div className="card hover:shadow-lg transition-all duration-300">
      {/* Match Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <div className="bg-emerald-100 text-emerald-600 w-12 h-12 rounded-xl flex items-center justify-center font-bold">
            {matchNumber}
          </div>
          <div>
            <h3 className="text-xl font-bold text-sage-900">
              {formatName(match.candidate.firstName)}
            </h3>
            <div className="flex items-center space-x-4 text-sm text-sage-600">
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
          <div className="bg-gradient-to-r from-emerald-500 to-gold-500 text-white px-4 py-2 rounded-xl shadow-lg">
            <div className="flex items-center space-x-2">
              <Star className="h-4 w-4 fill-current" />
              <span className="text-lg font-bold">{getCompatibilityPercentage()}%</span>
            </div>
          </div>
          <p className="text-xs text-sage-500 mt-1">Compatibility</p>
        </div>
      </div>

      {/* Candidate Information */}
      <div className="space-y-4 mb-6">
        {/* Education */}
        <div className="flex items-center space-x-3">
          <div className="bg-emerald-100 p-2 rounded-lg">
            <GraduationCap className="h-5 w-5 text-emerald-600" />
          </div>
          <span className="text-sage-700 font-medium">{getEducationLabel(match.candidate.educationLevel)}</span>
        </div>

        {/* Bio */}
        {match.candidate.bio && (
          <div className="bg-green-50 rounded-xl p-4 border border-sage-100">
            <h4 className="font-semibold text-sage-800 mb-2 flex items-center space-x-2">
              <Sparkles className="h-4 w-4 text-gold-500" />
              <span>About</span>
            </h4>
            <p className="text-sage-700 text-sm leading-relaxed">{match.candidate.bio}</p>
          </div>
        )}

        {/* Value Compatibility */}
        <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100">
          <h4 className="font-semibold text-emerald-800 mb-3">Value Priorities</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div className="flex justify-between">
              <span className="text-sage-600">Deen (Faith):</span>
              <span className="font-medium text-emerald-700">
                #{match.candidate.values.deen} - {getValueLabel(match.candidate.values.deen)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sage-600">Family:</span>
              <span className="font-medium text-emerald-700">
                #{match.candidate.values.family} - {getValueLabel(match.candidate.values.family)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sage-600">Career:</span>
              <span className="font-medium text-emerald-700">
                #{match.candidate.values.career} - {getValueLabel(match.candidate.values.career)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sage-600">Financial Stability:</span>
              <span className="font-medium text-emerald-700">
                #{match.candidate.values.financialStability} - {getValueLabel(match.candidate.values.financialStability)}
              </span>
            </div>
            <div className="flex justify-between md:col-span-2">
              <span className="text-sage-600">Lifestyle:</span>
              <span className="font-medium text-emerald-700">
                #{match.candidate.values.lifestyle} - {getValueLabel(match.candidate.values.lifestyle)}
              </span>
            </div>
          </div>
        </div>

        {/* Compatibility Insights */}
        {parseMatchingReasons() && (
          <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
            <h4 className="font-semibold text-blue-800 mb-3 flex items-center space-x-2">
              <Info className="h-4 w-4" />
              <span>Why We Matched You</span>
            </h4>
            
            {(() => {
              const reasons = parseMatchingReasons();
              if (!reasons) return null;
              
              return (
                <div className="space-y-4">
                  {reasons.summary && (
                    <div className="bg-white rounded-lg p-3 border border-blue-100">
                      <p className="text-blue-900 text-sm leading-relaxed">{reasons.summary}</p>
                    </div>
                  )}
                  
                  {reasons.strengths && reasons.strengths.length > 0 && (
                    <div>
                      <h5 className="font-medium text-blue-800 mb-2 flex items-center space-x-2">
                        <CheckCircle className="h-3 w-3 text-green-600" />
                        <span className="text-xs">Compatibility Strengths</span>
                      </h5>
                      <ul className="space-y-1">
                        {reasons.strengths.map((strength, index) => (
                          <li key={index} className="text-xs text-blue-700 flex items-start space-x-2">
                            <span className="text-green-500 mt-0.5">•</span>
                            <span>{strength}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  
                  {reasons.challenges && reasons.challenges.length > 0 && (
                    <div>
                      <h5 className="font-medium text-blue-800 mb-2 flex items-center space-x-2">
                        <AlertTriangle className="h-3 w-3 text-amber-600" />
                        <span className="text-xs">Areas to Discuss</span>
                      </h5>
                      <ul className="space-y-1">
                        {reasons.challenges.map((challenge, index) => (
                          <li key={index} className="text-xs text-blue-700 flex items-start space-x-2">
                            <span className="text-amber-500 mt-0.5">•</span>
                            <span>{challenge}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </div>

      {/* Decision Form */}
      {showDecisionForm ? (
        <div className="bg-green-50 rounded-xl p-4 space-y-4 border border-sage-200">
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-sage-900">
              {selectedDecision === DecisionType.INTERESTED ? 'Express Interest' :
               selectedDecision === DecisionType.MAYBE ? 'Mark as Maybe' : 'Decline Match'}
            </h4>
            <button
              onClick={() => setShowDecisionForm(false)}
              className="text-sage-400 hover:text-sage-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div>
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
                  ? "What interests you about this match?"
                  : "Any thoughts about this match?"
              }
            />
          </div>

          <div className="flex space-x-3">
            <button
              onClick={handleSubmitDecision}
              disabled={isSubmitting}
              className={`flex-1 py-3 px-4 rounded-xl font-medium transition-colors disabled:opacity-50 ${
                selectedDecision === DecisionType.INTERESTED
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : selectedDecision === DecisionType.MAYBE
                  ? 'bg-blue-600 hover:bg-blue-700 text-white'
                  : 'bg-sage-600 hover:bg-sage-700 text-white'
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
            className={`flex-1 py-3 px-6 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center space-x-2 ${
              canShowInterest
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg hover:shadow-xl'
                : 'bg-sage-300 text-sage-500 cursor-not-allowed'
            }`}
          >
            <Heart className="h-4 w-4" />
            <span>Express Interest</span>
          </button>

          <button
            onClick={() => handleDecisionClick(DecisionType.MAYBE)}
            className="flex-1 py-3 px-6 rounded-xl font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-all duration-200 shadow-lg hover:shadow-xl"
          >
            Maybe Later
          </button>

          <button
            onClick={() => handleDecisionClick(DecisionType.DECLINED)}
            className="flex-1 py-3 px-6 rounded-xl font-semibold bg-sage-600 hover:bg-sage-700 text-white transition-all duration-200 shadow-lg hover:shadow-xl"
          >
            Not a Match
          </button>
        </div>
      )}
    </div>
  );
}
