'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { apiPost } from '@/lib/net/apiFetch.client';
import { apiFetchClient } from '@/lib/net/apiFetch.client';
import { Phase1ProfileRequestSchema, Phase1ProfileResponseSchema, type Phase1ProfileRequest, type Phase1ProfileResponse } from '@/contracts/profile';
import { getErrorMessage } from '@/lib/ui/errorMap';
import { User, MapPin, BookOpen, Heart, Home, Baby } from 'lucide-react';

export default function Phase1Form() {
  const [firstName, setFirstName] = useState<string>('');
  const [lastName, setLastName] = useState<string>('');
  const [age, setAge] = useState<string>('');
  const [city, setCity] = useState<string>('');
  const [gender, setGender] = useState<string>('');
  const [bio, setBio] = useState<string>('');
  const [willingToRelocate, setWillingToRelocate] = useState<string>('');
  const [prayerFrequency, setPrayerFrequency] = useState<string>('');
  const [hijabView, setHijabView] = useState<string>('');
  const [educationLevel, setEducationLevel] = useState<string>('');
  const [smokingView, setSmokingView] = useState<string>('');
  const [hasChildren, setHasChildren] = useState<boolean>(false);
  const [wantsChildren, setWantsChildren] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [communityPool, setCommunityPool] = useState<string>('');
  const router = useRouter();

  useEffect(() => {
    const loadCommunityInfo = async () => {
      try {
        const response = await apiFetchClient('/api/community/my-pool');
        if (response.ok) {
          const data = await response.json();
          setCommunityPool(data.name);
        }
      } catch (err) {
        console.error('Failed to load community info');
      }
    };
    loadCommunityInfo();
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    
    try {
      // Validate required enum fields
      if (!['male', 'female', 'other'].includes(gender)) {
        setError('Please select a valid gender');
        setIsLoading(false);
        return;
      }
      
      if (!['yes', 'no', 'maybe'].includes(willingToRelocate)) {
        setError('Please select your willingness to relocate');
        setIsLoading(false);
        return;
      }
      
      const requestData: Phase1ProfileRequest = {
        firstName,
        lastName,
        age: parseInt(age, 10),
        city,
        gender: gender as 'male' | 'female' | 'other',
        bio: bio || undefined,
        willingToRelocate: willingToRelocate as 'yes' | 'no' | 'maybe',
        prayerFrequency: prayerFrequency as '5_times' | '4_times' | '3_times' | '2_times' | '1_time' | 'irregular',
        hijabView: hijabView as 'required' | 'preferred' | 'optional' | 'not_required',
        educationLevel: educationLevel as 'high_school' | 'some_college' | 'bachelors' | 'masters' | 'phd' | 'trade_school',
        smokingView: smokingView as 'never' | 'rarely' | 'socially' | 'regularly',
        hasChildren,
        wantsChildren,
      };
      
      // Validate request data
      const validationResult = Phase1ProfileRequestSchema.safeParse(requestData);
      if (!validationResult.success) {
        setError(getErrorMessage('invalid_input'));
        setIsLoading(false);
        return;
      }
      
      await apiPost<Phase1ProfileRequest, Phase1ProfileResponse>(
        '/api/profile/phase1',
        requestData,
        Phase1ProfileResponseSchema
      );

      router.push('/onboarding/phase2');
    } catch (error: unknown) {
      let errorMessage = getErrorMessage('phase1_save_failed');
      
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
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-sage-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="bg-emerald-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
            <User className="h-8 w-8 text-emerald-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Create Your Profile</h1>
          <p className="text-gray-600">Phase 1: Basic Information & Core Values</p>
          {communityPool && (
            <p className="text-emerald-600 font-medium mt-2">Community: {communityPool}</p>
          )}
        </div>

        {/* Progress Bar */}
        <div className="max-w-md mx-auto mb-8">
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: '50%' }}></div>
          </div>
          <div className="flex justify-between text-sm text-gray-500 mt-2">
            <span>Profile Setup</span>
            <span>Value Rankings</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="max-w-2xl mx-auto space-y-8">
          {/* Basic Information */}
          <div className="card">
            <h2 className="text-xl font-semibold text-gray-900 mb-6 flex items-center">
              <User className="h-5 w-5 mr-2 text-emerald-600" />
              Basic Information
            </h2>

            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="firstName" className="block text-sm font-medium text-gray-700 mb-2">
                  First Name *
                </label>
                <input
                  id="firstName"
                  type="text"
                  required
                  className="input-field"
                  value={firstName}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFirstName(e.target.value)}
                  placeholder="Your first name"
                />
              </div>

              <div>
                <label htmlFor="lastName" className="block text-sm font-medium text-gray-700 mb-2">
                  Last Name *
                </label>
                <input
                  id="lastName"
                  type="text"
                  required
                  className="input-field"
                  value={lastName}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setLastName(e.target.value)}
                  placeholder="Your last name"
                />
              </div>

              <div>
                <label htmlFor="age" className="block text-sm font-medium text-gray-700 mb-2">
                  Age *
                </label>
                <input
                  id="age"
                  type="number"
                  required
                  min="18"
                  max="100"
                  className="input-field"
                  value={age}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAge(e.target.value)}
                  placeholder="Your age"
                />
              </div>

              <div>
                <label htmlFor="gender" className="block text-sm font-medium text-gray-700 mb-2">
                  Gender *
                </label>
                <select
                  id="gender"
                  required
                  className="input-field"
                  value={gender}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setGender(e.target.value)}
                >
                  <option value="">Select gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label htmlFor="city" className="block text-sm font-medium text-gray-700 mb-2">
                  <MapPin className="inline h-4 w-4 mr-1" />
                  City *
                </label>
                <input
                  id="city"
                  type="text"
                  required
                  className="input-field"
                  value={city}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCity(e.target.value)}
                  placeholder="Your current city"
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="bio" className="block text-sm font-medium text-gray-700 mb-2">
                  Brief Introduction
                </label>
                <textarea
                  id="bio"
                  className="input-field resize-none"
                  rows={3}
                  maxLength={500}
                  value={bio}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setBio(e.target.value)}
                  placeholder="Tell us a bit about yourself (optional)"
                />
              </div>
            </div>
          </div>

          {/* Core Filtering Questions */}
          <div className="card">
            <h2 className="text-xl font-semibold text-gray-900 mb-6 flex items-center">
              <Heart className="h-5 w-5 mr-2 text-emerald-600" />
              Core Values & Preferences
            </h2>

            <div className="space-y-6">
              <div>
                <label htmlFor="willingToRelocate" className="block text-sm font-medium text-gray-700 mb-2">
                  Willing to Relocate? *
                </label>
                <select
                  id="willingToRelocate"
                  required
                  className="input-field"
                  value={willingToRelocate}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setWillingToRelocate(e.target.value)}
                >
                  <option value="">Select preference</option>
                  <option value="yes">Yes, anywhere</option>
                  <option value="maybe">Within my country</option>
                  <option value="no">No, I cannot relocate</option>
                </select>
              </div>

              <div>
                <label htmlFor="prayerFrequency" className="block text-sm font-medium text-gray-700 mb-2">
                  Prayer Frequency *
                </label>
                <select
                  id="prayerFrequency"
                  required
                  className="input-field"
                  value={prayerFrequency}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setPrayerFrequency(e.target.value)}
                >
                  <option value="">Select frequency</option>
                  <option value="5_times">5 times daily</option>
                  <option value="4_times">Regularly</option>
                  <option value="3_times">Sometimes</option>
                  <option value="irregular">Rarely</option>
                </select>
              </div>

              <div>
                <label htmlFor="hijabView" className="block text-sm font-medium text-gray-700 mb-2">
                  View on Hijab *
                </label>
                <select
                  id="hijabView"
                  required
                  className="input-field"
                  value={hijabView}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setHijabView(e.target.value)}
                >
                  <option value="">Select view</option>
                  <option value="required">Obligatory</option>
                  <option value="preferred">Recommended</option>
                  <option value="optional">Personal choice</option>
                  <option value="not_required">Unimportant</option>
                </select>
              </div>

              <div>
                <label htmlFor="educationLevel" className="block text-sm font-medium text-gray-700 mb-2">
                  <BookOpen className="inline h-4 w-4 mr-1" />
                  Education Level *
                </label>
                <select
                  id="educationLevel"
                  required
                  className="input-field"
                  value={educationLevel}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setEducationLevel(e.target.value)}
                >
                  <option value="">Select education level</option>
                  <option value="high_school">High School</option>
                  <option value="bachelors">Bachelor's Degree</option>
                  <option value="masters">Master's Degree</option>
                  <option value="phd">PhD</option>
                  <option value="trade_school">Vocational Training</option>
                  <option value="some_college">Other</option>
                </select>
              </div>

              <div>
                <label htmlFor="smokingView" className="block text-sm font-medium text-gray-700 mb-2">
                  View on Smoking *
                </label>
                <select
                  id="smokingView"
                  required
                  className="input-field"
                  value={smokingView}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setSmokingView(e.target.value)}
                >
                  <option value="">Select view</option>
                  <option value="never">Never acceptable</option>
                  <option value="socially">Socially acceptable</option>
                  <option value="regularly">No preference</option>
                  <option value="rarely">No strong preference</option>
                </select>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="hasChildren" className="block text-sm font-medium text-gray-700 mb-2">
                    <Baby className="inline h-4 w-4 mr-1" />
                    Do you have children? *
                  </label>
                  <select
                    id="hasChildren"
                    required
                    className="input-field"
                    value={hasChildren ? 'true' : 'false'}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setHasChildren(e.target.value === 'true')}
                  >
                    <option value="">Select option</option>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="wantsChildren" className="block text-sm font-medium text-gray-700 mb-2">
                    <Home className="inline h-4 w-4 mr-1" />
                    Do you want children? *
                  </label>
                  <select
                    id="wantsChildren"
                    required
                    className="input-field"
                    value={wantsChildren ? 'true' : 'false'}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setWantsChildren(e.target.value === 'true')}
                  >
                    <option value="">Select option</option>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div className="flex justify-center">
            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary px-8 disabled:opacity-50"
            >
              {isLoading ? 'Saving...' : 'Continue to Value Rankings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}