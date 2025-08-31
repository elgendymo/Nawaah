'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { apiPost } from '@/lib/net/apiFetch.client';
import { apiFetchClient } from '@/lib/net/apiFetch.client';
import {
  Phase2ProfileRequestSchema,
  Phase2ProfileResponseSchema,
  type Phase2ProfileRequest,
  type Phase2ProfileResponse,
} from '@/contracts/profile';
import { getErrorMessage } from '@/lib/ui/errorMap';
import { Star, Heart, Users, Briefcase, DollarSign, Home, CheckCircle } from 'lucide-react';

interface ValueRanking {
  id: string;
  label: string;
  description: string;
  rank: number;
}

const VALUES: ValueRanking[] = [
  {
    id: 'deen',
    label: 'Deen (Faith)',
    description: 'Religious commitment, Islamic knowledge, and spiritual growth',
    rank: 1,
  },
  {
    id: 'family',
    label: 'Family',
    description: 'Strong family bonds, respect for parents, and family values',
    rank: 2,
  },
  {
    id: 'career',
    label: 'Career',
    description: 'Professional ambition, career growth, and work satisfaction',
    rank: 3,
  },
  {
    id: 'financialStability',
    label: 'Financial Stability',
    description: 'Financial security, responsible money management, and stability',
    rank: 4,
  },
  {
    id: 'lifestyle',
    label: 'Lifestyle',
    description: 'Personal interests, hobbies, and lifestyle preferences',
    rank: 5,
  },
];

const VALUE_ICONS: Record<string, any> = {
  deen: Star,
  family: Users,
  career: Briefcase,
  financialStability: DollarSign,
  lifestyle: Home,
};

export default function Phase2Form() {
  const [rankings, setRankings] = useState<ValueRanking[]>(VALUES);
  const [draggedItem, setDraggedItem] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [profileName, setProfileName] = useState('');
  const router = useRouter();

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const response = await apiFetchClient('/api/me');
        if (response.ok) {
          const profile = await response.json();
          if (profile && profile.name) {
            setProfileName(profile.name);
          }
        }
      } catch (err) {
        console.error('Failed to load profile');
      }
    };

    loadProfile();
  }, []);

  const handleDragStart = (e: React.DragEvent, valueId: string) => {
    setDraggedItem(valueId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();

    if (!draggedItem) return;

    const draggedIndex = rankings.findIndex((item) => item.id === draggedItem);
    const newRankings = [...rankings];

    // Remove dragged item and insert at new position
    const removedItems = newRankings.splice(draggedIndex, 1);
    const removed = removedItems[0]!; // We know this exists since draggedIndex is valid
    newRankings.splice(targetIndex, 0, removed);

    // Update ranks
    const updatedRankings = newRankings.map((item, index) => ({
      ...item,
      rank: index + 1,
    }));

    setRankings(updatedRankings);
    setDraggedItem(null);
  };

  const moveValue = (fromIndex: number, direction: 'up' | 'down') => {
    const newRankings = [...rankings];
    const toIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1;

    if (toIndex < 0 || toIndex >= newRankings.length) return;

    // Swap items - we know these indices are valid due to bounds check above
    const temp = newRankings[fromIndex]!;
    newRankings[fromIndex] = newRankings[toIndex]!;
    newRankings[toIndex] = temp;

    // Update ranks
    const updatedRankings = newRankings.map((item, index) => ({
      ...item,
      rank: index + 1,
    }));

    setRankings(updatedRankings);
  };

  const handleSubmit = async () => {
    setIsLoading(true);
    setError('');

    try {
      // Safe way to extract rankings without object injection vulnerabilities
      const getRankByValueId = (valueId: string): number => {
        const ranking = rankings.find((r) => r.id === valueId);
        return ranking?.rank || VALUES.find((v) => v.id === valueId)?.rank || 1;
      };

      const requestData: Phase2ProfileRequest = {
        deenRank: getRankByValueId('deen'),
        familyRank: getRankByValueId('family'),
        careerRank: getRankByValueId('career'),
        financialStabilityRank: getRankByValueId('financialStability'),
        lifestyleRank: getRankByValueId('lifestyle'),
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
        } else if (error.message.includes('validation failed') || error.message.includes('Required') || error.message.includes('invalid_type')) {
          // Handle validation errors with user-friendly message
          errorMessage = 'We encountered an issue saving your profile. Please check your answers and try again. If the problem persists, please refresh the page.';
        } else if (error.message.includes('unauthorized') || error.message.includes('401')) {
          errorMessage = 'Your session has expired. Please refresh the page and try again.';
        } else {
          // For any other technical error, show a generic user-friendly message
          errorMessage = 'Something went wrong while saving your profile. Please try again in a moment.';
        }
      }
      
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-sage-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="bg-emerald-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
            <Heart className="h-8 w-8 text-emerald-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Complete Your Profile</h1>
          <p className="text-gray-600">Phase 2: Rank Your Core Values</p>
          {profileName && (
            <p className="text-emerald-600 font-medium mt-2">Welcome, {profileName}</p>
          )}
        </div>

        {/* Progress Bar */}
        <div className="max-w-md mx-auto mb-8">
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: '100%' }}></div>
          </div>
          <div className="flex justify-between text-sm text-gray-500 mt-2">
            <span className="text-emerald-600">✓ Profile Setup</span>
            <span className="text-emerald-600 font-medium">Value Rankings</span>
          </div>
        </div>

        <div className="max-w-2xl mx-auto">
          {/* Instructions */}
          <div className="card mb-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Rank Your Values</h2>
            <p className="text-gray-600 mb-4">
              Please rank these core values from 1 (most important) to 5 (least important) based on what
              matters most to you in a life partner. This helps us find your most compatible matches.
            </p>
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
              <p className="text-emerald-700 text-sm">
                💡 <strong>Tip:</strong> Drag and drop the cards below to reorder them, or use the arrow
                buttons on mobile devices.
              </p>
            </div>
          </div>

          {/* Value Rankings */}
          <form onSubmit={(e) => { e.preventDefault(); handleSubmit(); }} className="space-y-4">
            {rankings.map((value, index) => {
              const IconComponent = VALUE_ICONS[value.id];
              return (
                <div
                  key={value.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, value.id)}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, index)}
                  className={`card cursor-move transition-all duration-200 hover:shadow-lg ${
                    draggedItem === value.id ? 'opacity-50 transform rotate-2' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div
                        className={`
                          w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg
                          ${index === 0
                            ? 'bg-gradient-to-r from-emerald-500 to-emerald-600'
                            : index === 1
                            ? 'bg-gradient-to-r from-blue-500 to-blue-600'
                            : index === 2
                            ? 'bg-gradient-to-r from-purple-500 to-purple-600'
                            : index === 3
                            ? 'bg-gradient-to-r from-orange-500 to-orange-600'
                            : 'bg-gradient-to-r from-gray-500 to-gray-600'}
                        `}
                      >
                        {value.rank}
                      </div>

                      <div className="flex items-center space-x-3">
                        <div className="bg-gray-100 p-2 rounded-lg">
                          <IconComponent className="h-5 w-5 text-gray-600" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900">{value.label}</h3>
                          <p className="text-sm text-gray-600">{value.description}</p>
                        </div>
                      </div>
                    </div>

                    {/* Mobile controls */}
                    <div className="flex flex-col space-y-1 md:hidden">
                      <button
                        type="button"
                        onClick={() => moveValue(index, 'up')}
                        disabled={index === 0}
                        className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-50"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveValue(index, 'down')}
                        disabled={index === rankings.length - 1}
                        className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-50"
                      >
                        ↓
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            <div className="flex justify-center space-x-4 pt-6">
              <button
                type="button"
                onClick={() => router.push('/onboarding/phase1')}
                className="btn-secondary"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="btn-primary px-8 disabled:opacity-50 flex items-center space-x-2"
              >
                {isLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    <span>Completing...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-4 w-4" />
                    <span>Complete Profile</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}