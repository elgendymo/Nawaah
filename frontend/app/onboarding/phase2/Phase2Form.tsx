'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiPost } from '@/lib/net/apiFetch.client';
import {
  Phase2ProfileRequestSchema,
  Phase2ProfileResponseSchema,
  type Phase2ProfileRequest,
  type Phase2ProfileResponse,
} from '@/contracts/profile';
import { getErrorMessage } from '@/lib/ui/errorMap';

export default function Phase2Form() {
  const [rankings, setRankings] = useState({
    deenRank: '',
    familyRank: '',
    careerRank: '',
    financialStabilityRank: '',
    lifestyleRank: '',
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const requestData: Phase2ProfileRequest = {
        deenRank: parseInt(rankings.deenRank, 10),
        familyRank: parseInt(rankings.familyRank, 10),
        careerRank: parseInt(rankings.careerRank, 10),
        financialStabilityRank: parseInt(rankings.financialStabilityRank, 10),
        lifestyleRank: parseInt(rankings.lifestyleRank, 10),
      };

      const validationResult = Phase2ProfileRequestSchema.safeParse(requestData);
      if (!validationResult.success) {
        setError(getErrorMessage('invalid_input'));
        setIsLoading(false);
        return;
      }

      await apiPost<Phase2ProfileRequest, Phase2ProfileResponse>(
        '/api/profile/phase2',
        requestData,
        Phase2ProfileResponseSchema
      );

      router.push('/dashboard');
    } catch (error: unknown) {
      let errorMessage = getErrorMessage('phase2_save_failed');
      
      if (error instanceof Error) {
        // Handle specific API errors
        if (error.message.includes('501') || error.message.includes('Not implemented')) {
          errorMessage = 'This feature is currently under development. Please try again later or skip to continue.';
        } else if (error.message.includes('500')) {
          errorMessage = 'Server error. Please try again in a moment.';
        } else if (error.message.includes('404')) {
          errorMessage = 'Service temporarily unavailable. Please try again later.';
        } else if (error.message.includes('network') || error.message.includes('fetch')) {
          errorMessage = getErrorMessage('network_error');
        } else {
          errorMessage = error.message;
        }
      }
      
      setError(errorMessage);
      setIsLoading(false);
    }
  };

  const handleRankingChange = (key: string, value: string) => {
    setRankings(prev => ({ ...prev, [key]: value }));
  };

  const rankingLabels = {
    deenRank: 'Religious Practice',
    familyRank: 'Family Orientation',
    careerRank: 'Career Focus',
    financialStabilityRank: 'Financial Stability',
    lifestyleRank: 'Lifestyle Compatibility',
  };

  return (
    <form onSubmit={handleSubmit} className="card space-y-6 max-w-2xl mx-auto">
      <div className="text-center mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Rankings & Values</h1>
        <p className="text-gray-600 text-sm">
          Rank each category from 1 (most important) to 5 (least important). Each rank must be unique.
        </p>
      </div>
      
      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Life Priority Rankings</h2>
        <div className="grid grid-cols-1 gap-4">
          {Object.entries(rankings).map(([key, value]) => (
            <div key={key}>
              <label htmlFor={key} className="block text-sm font-medium text-gray-700 mb-2">
                {rankingLabels[key as keyof typeof rankingLabels]} *
              </label>
              <select
                id={key}
                required
                className="input-field"
                value={value}
                onChange={e => handleRankingChange(key, e.target.value)}
              >
                <option value="">Select rank</option>
                <option value="1">1 - Most Important</option>
                <option value="2">2 - Very Important</option>
                <option value="3">3 - Important</option>
                <option value="4">4 - Somewhat Important</option>
                <option value="5">5 - Least Important</option>
              </select>
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm"
        >
          {error}
        </div>
      )}

      <div className="flex gap-4">
        <button
          type="button"
          className="btn-secondary w-full"
          onClick={() => router.push('/onboarding/phase1')}
          disabled={isLoading}
        >
          Back to Phase 1
        </button>
        <button
          type="submit"
          className="btn-primary w-full disabled:opacity-50"
          disabled={isLoading}
        >
          {isLoading ? 'Saving...' : 'Complete Setup'}
        </button>
      </div>
    </form>
  );
}