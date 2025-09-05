'use client';

import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { Match, DecisionType, MatchingReasons } from '@/types';
import { MapPin, GraduationCap, Heart, X, Star, Sparkles, Info, CheckCircle, AlertTriangle } from 'lucide-react';

interface MatchCardProps {
  match: Match;
  onDecision: (matchId: string, decision: DecisionType, notes?: string) => void;
  canShowInterest: boolean;
  matchNumber: number;
  variant?: 'default' | 'compact';
}

/**
 * Match card component for displaying candidate information and decision making
 * Supports both default and compact variants with full accessibility
 */
export function MatchCard({ match, onDecision, canShowInterest, matchNumber, variant = 'default' }: MatchCardProps) {
  const [showDecisionForm, setShowDecisionForm] = useState(false);
  const [selectedDecision, setSelectedDecision] = useState<DecisionType | null>(null);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const firstButtonRef = useRef<HTMLButtonElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  /**
   * Formats candidate name with privacy protection
   * Only shows first initial of last name
   */
  const formatName = useCallback((firstName: string, lastName?: string) => {
    if (!firstName) return 'Anonymous';
    if (!lastName) return firstName;
    return `${firstName} ${lastName.charAt(0)}.`;
  }, []);

  /**
   * Gets compatibility percentage with fallback calculation
   * Ensures valid percentage range (0-100)
   */
  const compatibilityPercentage = useMemo(() => {
    let percentage: number;
    if (match.compatibilityScorePct !== undefined) {
      percentage = Math.round(match.compatibilityScorePct);
    } else {
      percentage = Math.round((1 - match.compatibilityScore / 10) * 100);
    }
    // Ensure valid range
    return Math.max(0, Math.min(100, percentage));
  }, [match.compatibilityScorePct, match.compatibilityScore]);

  /**
   * Safely parses matching reasons from string or object
   * Returns null if parsing fails
   */
  const matchingReasons = useMemo((): MatchingReasons | null => {
    if (!match.reasons) return null;
    
    if (typeof match.reasons === 'string') {
      try {
        return JSON.parse(match.reasons) as MatchingReasons;
      } catch {
        return null;
      }
    }
    
    return match.reasons as MatchingReasons;
  }, [match.reasons]);

  /**
   * Helper function to parse matching reasons (for backward compatibility)
   * Used in JSX render sections
   */
  const parseMatchingReasons = useCallback(() => matchingReasons, [matchingReasons]);

  /**
   * Helper function to get compatibility percentage (for backward compatibility)
   * Used in default variant JSX
   */
  const getCompatibilityPercentage = useCallback(() => compatibilityPercentage, [compatibilityPercentage]);

  /**
   * Handles decision button clicks with validation
   * Prevents interest if limit reached
   */
  const handleDecisionClick = useCallback((decision: DecisionType) => {
    if (decision === DecisionType.INTERESTED && !canShowInterest) {
      return; // Prevent showing interest if limit reached
    }
    setSelectedDecision(decision);
    setShowDecisionForm(true);
  }, [canShowInterest]);

  /**
   * Handles decision form submission with proper error handling and AbortController
   * Resets form state on success
   */
  const handleSubmitDecision = useCallback(async () => {
    if (!selectedDecision) return;

    // Create AbortController for this request
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsSubmitting(true);
    setError(null);
    
    try {
      await onDecision(match.id, selectedDecision, notes);
      
      if (controller.signal.aborted) return;
      
      setShowDecisionForm(false);
      setNotes('');
      setSelectedDecision(null);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      
      // Set user-friendly error message
      const errorMessage = error instanceof Error ? error.message : 'Failed to submit decision';
      setError(errorMessage);
    } finally {
      if (!controller.signal.aborted) {
        setIsSubmitting(false);
      }
    }
  }, [selectedDecision, match.id, notes, onDecision]);

  /**
   * Gets human-readable label for value ranking
   * Returns empty string for invalid ranks
   */
  const getValueLabel = useCallback((rank: number) => {
    const labels = ['Most Important', 'Very Important', 'Important', 'Somewhat Important', 'Least Important'];
    return labels[rank - 1] || 'Not specified';
  }, []);

  /**
   * Gets human-readable education level label
   * Prevents object injection with validation
   */
  const getEducationLabel = useCallback((level: string) => {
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
    return validLevels.includes(level) ? labels[level] : level || 'Not specified';
  }, []);

  /**
   * Keyboard navigation handler for match card
   * Handles Escape to close forms and Arrow keys for navigation
   */
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && showDecisionForm) {
      e.preventDefault();
      setShowDecisionForm(false);
      setSelectedDecision(null);
      setNotes('');
      firstButtonRef.current?.focus();
    }
  }, [showDecisionForm]);

  /**
   * Handles keyboard navigation within decision forms
   */
  const handleDecisionFormKeyDown = useCallback((e: React.KeyboardEvent, action: () => void) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      action();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setShowDecisionForm(false);
      setSelectedDecision(null);
      setNotes('');
      firstButtonRef.current?.focus();
    }
  }, []);

  /**
   * Focus management for decision form
   */
  useEffect(() => {
    if (showDecisionForm && firstButtonRef.current) {
      firstButtonRef.current.focus();
    }
  }, [showDecisionForm]);

  /**
   * Cleanup on unmount - abort any pending requests
   */
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  // Memoize candidate name for performance
  const candidateName = useMemo(() => 
    formatName(match.candidate.firstName), 
    [match.candidate.firstName, formatName]
  );

  if (variant === 'compact') {
    return (
      <div 
        ref={cardRef}
        className="card hover:shadow-lg transition-all duration-300 bg-gradient-to-br from-white to-green-50/30 focus-within:ring-2 focus-within:ring-emerald-500 focus-within:ring-offset-2"
        role="article"
        aria-labelledby={`match-${matchNumber}-heading`}
        onKeyDown={handleKeyDown}
        tabIndex={0}
      >
        {/* Compact Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div 
              className="bg-emerald-100 text-emerald-600 w-10 h-10 rounded-xl flex items-center justify-center font-bold"
              aria-label={`Match number ${matchNumber}`}
            >
              {matchNumber}
            </div>
            <div>
              <h3 
                id={`match-${matchNumber}-heading`}
                className="text-lg font-bold text-sage-900"
                role="heading"
                aria-level={3}
              >
                {candidateName}
              </h3>
              <div className="flex items-center space-x-3 text-sm text-sage-600" role="group" aria-label="Candidate details">
                <span aria-label={`${match.candidate.age} years old`}>Age {match.candidate.age}</span>
                <span className="flex items-center space-x-1">
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  <span aria-label={`Located in ${match.candidate.city || 'Unknown location'}`}>{match.candidate.city || 'Unknown location'}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="text-right">
            <div 
              className="bg-gradient-to-r from-emerald-500 to-gold-500 text-white px-3 py-1 rounded-lg shadow"
              role="group"
              aria-label={`${compatibilityPercentage} percent compatibility`}
            >
              <div className="flex items-center space-x-1">
                <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                <span className="text-sm font-bold">{compatibilityPercentage}%</span>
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
          <div className="flex gap-2" role="group" aria-label="Match decision options">
            <button
              ref={firstButtonRef}
              onClick={() => handleDecisionClick(DecisionType.INTERESTED)}
              disabled={!canShowInterest}
              className={`flex-1 py-2 px-3 rounded-lg font-medium text-sm transition-all duration-200 flex items-center justify-center space-x-1 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 ${
                canShowInterest
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow'
                  : 'bg-sage-300 text-sage-500 cursor-not-allowed'
              }`}
              aria-label={canShowInterest ? 'Express interest in this match' : 'Interest limit reached - cannot express more interest'}
              aria-describedby={!canShowInterest ? 'interest-limit-message' : undefined}
            >
              <Heart className="h-3 w-3" aria-hidden="true" />
              <span>Interest</span>
            </button>

            <button
              onClick={() => handleDecisionClick(DecisionType.MAYBE)}
              className="flex-1 py-2 px-3 rounded-lg font-medium text-sm bg-blue-600 hover:bg-blue-700 text-white transition-all duration-200 shadow focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              aria-label="Mark this match as maybe for later consideration"
            >
              Maybe
            </button>

            <button
              onClick={() => handleDecisionClick(DecisionType.DECLINED)}
              className="flex-1 py-2 px-3 rounded-lg font-medium text-sm bg-sage-600 hover:bg-sage-700 text-white transition-all duration-200 shadow focus:outline-none focus:ring-2 focus:ring-sage-500 focus:ring-offset-2"
              aria-label="Decline this match"
            >
              Pass
            </button>
          </div>
        )}
        
        {!canShowInterest && (
          <div id="interest-limit-message" className="sr-only">
            You have reached your limit for expressing interest. You can still mark matches as maybe or pass.
          </div>
        )}
      </div>
    );
  }

  // Default variant (existing full-size card with improvements)
  return (
    <div 
      ref={cardRef}
      className="card hover:shadow-lg transition-all duration-300 bg-gradient-to-br from-white to-green-50/30 focus-within:ring-2 focus-within:ring-emerald-500 focus-within:ring-offset-2"
      role="article"
      aria-labelledby={`match-${matchNumber}-heading-full`}
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      {/* Match Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <div className="bg-emerald-100 text-emerald-600 w-12 h-12 rounded-xl flex items-center justify-center font-bold">
            {matchNumber}
          </div>
          <div>
            <h3 
              id={`match-${matchNumber}-heading-full`}
              className="text-xl font-bold text-sage-900"
              role="heading"
              aria-level={3}
            >
              {candidateName}
            </h3>
            <div className="flex items-center space-x-4 text-sm text-sage-600" role="group" aria-label="Candidate details">
              <span aria-label={`${match.candidate.age} years old`}>Age {match.candidate.age}</span>
              <span className="flex items-center space-x-1">
                <MapPin className="h-3 w-3" aria-hidden="true" />
                <span aria-label={`Located in ${match.candidate.city || 'Unknown location'}`}>{match.candidate.city || 'Unknown location'}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="text-right">
          <div 
            className="bg-gradient-to-r from-emerald-500 to-gold-500 text-white px-4 py-2 rounded-xl shadow-lg"
            role="group"
            aria-label={`${compatibilityPercentage} percent compatibility`}
          >
            <div className="flex items-center space-x-2">
              <Star className="h-4 w-4 fill-current" aria-hidden="true" />
              <span className="text-lg font-bold">{compatibilityPercentage}%</span>
            </div>
          </div>
          <p className="text-xs text-sage-500 mt-1">Compatibility</p>
        </div>
      </div>

      {/* Candidate Information */}
      <div className="space-y-4 mb-6">
        {/* Education */}
        <div className="flex items-center space-x-3" role="group" aria-label="Education information">
          <div className="bg-emerald-100 p-2 rounded-lg" aria-hidden="true">
            <GraduationCap className="h-5 w-5 text-emerald-600" />
          </div>
          <span className="text-sage-700 font-medium" aria-label={`Education: ${getEducationLabel(match.candidate.educationLevel)}`}>
            {getEducationLabel(match.candidate.educationLevel)}
          </span>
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
              onClick={() => {
                setShowDecisionForm(false);
                setSelectedDecision(null);
                setNotes('');
                setError(null);
              }}
              className="text-sage-400 hover:text-sage-600 focus:outline-none focus:ring-2 focus:ring-sage-500 focus:ring-offset-2 rounded"
              aria-label="Close decision form"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div>
            <label htmlFor={`notes-full-${match.id}`} className="block text-sm font-medium text-sage-700 mb-2">
              Notes (Optional)
            </label>
            <textarea
              id={`notes-full-${match.id}`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="input-field resize-none"
              placeholder={
                selectedDecision === DecisionType.INTERESTED
                  ? "What interests you about this match?"
                  : "Any thoughts about this match?"
              }
              aria-describedby={`notes-help-full-${match.id}`}
            />
            <div id={`notes-help-full-${match.id}`} className="sr-only">
              Add any personal notes about your decision for this match. This information is private and helps you remember your thoughts.
            </div>
            {error && (
              <div 
                role="alert"
                aria-live="assertive"
                className="mt-2 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm"
              >
                <div className="flex items-center space-x-2">
                  <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                          d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>⚠️ {error}</span>
                </div>
              </div>
            )}
          </div>

          <div className="flex space-x-3" role="group" aria-label="Decision confirmation">
            <button
              onClick={handleSubmitDecision}
              onKeyDown={(e) => handleDecisionFormKeyDown(e, handleSubmitDecision)}
              disabled={isSubmitting}
              className={`flex-1 py-3 px-4 rounded-xl font-medium transition-colors disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                selectedDecision === DecisionType.INTERESTED
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white focus:ring-emerald-500'
                  : selectedDecision === DecisionType.MAYBE
                  ? 'bg-blue-600 hover:bg-blue-700 text-white focus:ring-blue-500'
                  : 'bg-sage-600 hover:bg-sage-700 text-white focus:ring-sage-500'
              }`}
              aria-label={`Confirm ${selectedDecision === DecisionType.INTERESTED ? 'interest' : selectedDecision === DecisionType.MAYBE ? 'maybe' : 'decline'} decision for ${candidateName}`}
            >
              {isSubmitting ? (
                <span className="flex items-center justify-center space-x-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Submitting...</span>
                </span>
              ) : (
                'Confirm Decision'
              )}
            </button>
            <button
              onClick={() => {
                setShowDecisionForm(false);
                setSelectedDecision(null);
                setNotes('');
                setError(null);
              }}
              onKeyDown={(e) => handleDecisionFormKeyDown(e, () => {
                setShowDecisionForm(false);
                setSelectedDecision(null);
                setNotes('');
                setError(null);
              })}
              className="btn-outline focus:outline-none focus:ring-2 focus:ring-sage-500 focus:ring-offset-2"
              aria-label="Cancel decision and close form"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row gap-3" role="group" aria-label="Match decision options">
          <button
            ref={firstButtonRef}
            onClick={() => handleDecisionClick(DecisionType.INTERESTED)}
            disabled={!canShowInterest}
            className={`flex-1 py-3 px-6 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center space-x-2 focus:outline-none focus:ring-2 focus:ring-offset-2 ${
              canShowInterest
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg hover:shadow-xl focus:ring-emerald-500'
                : 'bg-sage-300 text-sage-500 cursor-not-allowed focus:ring-sage-300'
            }`}
            aria-label={canShowInterest ? `Express interest in ${candidateName}` : 'Interest limit reached - cannot express more interest'}
            aria-describedby={!canShowInterest ? 'interest-limit-message-full' : undefined}
          >
            <Heart className="h-4 w-4" aria-hidden="true" />
            <span>Express Interest</span>
          </button>

          <button
            onClick={() => handleDecisionClick(DecisionType.MAYBE)}
            className="flex-1 py-3 px-6 rounded-xl font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-all duration-200 shadow-lg hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            aria-label={`Mark ${candidateName} as maybe for later consideration`}
          >
            Maybe Later
          </button>

          <button
            onClick={() => handleDecisionClick(DecisionType.DECLINED)}
            className="flex-1 py-3 px-6 rounded-xl font-semibold bg-sage-600 hover:bg-sage-700 text-white transition-all duration-200 shadow-lg hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-sage-500 focus:ring-offset-2"
            aria-label={`Decline ${candidateName} as a match`}
          >
            Not a Match
          </button>
        </div>
      )}
      
      {!canShowInterest && (
        <div id="interest-limit-message-full" className="sr-only">
          You have reached your limit for expressing interest. You can still mark matches as maybe or pass.
        </div>
      )}
      
      {/* Screen reader announcements */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {isSubmitting && 'Submitting your decision, please wait'}
        {error && `Error: ${error}`}
        {showDecisionForm && 'Decision form opened. Use Tab to navigate, Escape to close.'}
      </div>
    </div>
  );
}
