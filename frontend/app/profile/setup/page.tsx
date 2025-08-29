'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { apiFetchClient } from '@/lib/net/apiFetch.client';
import { Phase1FormData, Gender, RelocatePreference, PrayerFrequency, HijabView, EducationLevel, SmokingView } from '@/types';
import { User, MapPin, BookOpen, Heart, Home, Baby } from 'lucide-react';
import { getErrorMessage } from '@/lib/error-handler';

export default function ProfileSetupPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [communityPool, setCommunityPool] = useState('');
  const router = useRouter();

  const { register, handleSubmit, formState: { errors }, watch } = useForm<Phase1FormData>();

  useEffect(() => {
    const loadCommunityInfo = async () => {
      try {
        const response = await apiFetchClient('/api/community/my-pool');
        if (response.ok) {
          const pool = await response.json();
          setCommunityPool(pool.name);
        }
      } catch (err) {
        console.error('Failed to load community info');
      }
    };
    loadCommunityInfo();
  }, []);

  const onSubmit = async (data: Phase1FormData) => {
    setIsLoading(true);
    setError('');

    try {
      const response = await apiFetchClient('/api/profile/phase1', {
        method: 'POST',
        body: data,
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to save profile');
      }
      
      router.push('/profile/complete');
    } catch (err: unknown) {
      const errorMessage = getErrorMessage(err, 'Failed to save profile');
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-green-50">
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

        <form onSubmit={handleSubmit(onSubmit)} className="max-w-2xl mx-auto space-y-8">
          {/* Basic Information */}
          <div className="card">
            <h2 className="text-xl font-semibold text-gray-900 mb-6 flex items-center">
              <User className="h-5 w-5 mr-2 text-emerald-600" />
              Basic Information
            </h2>

            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  First Name *
                </label>
                <input
                  type="text"
                  {...register('firstName', { required: 'First name is required' })}
                  className="input-field"
                  placeholder="Your first name"
                />
                {errors.firstName && (
                  <p className="text-red-500 text-sm mt-1">{errors.firstName.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Last Name *
                </label>
                <input
                  type="text"
                  {...register('lastName', { required: 'Last name is required' })}
                  className="input-field"
                  placeholder="Your last name"
                />
                {errors.lastName && (
                  <p className="text-red-500 text-sm mt-1">{errors.lastName.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Age *
                </label>
                <input
                  type="number"
                  min="18"
                  max="65"
                  {...register('age', {
                    required: 'Age is required',
                    min: { value: 18, message: 'Must be at least 18' },
                    max: { value: 65, message: 'Must be under 65' }
                  })}
                  className="input-field"
                  placeholder="Your age"
                />
                {errors.age && (
                  <p className="text-red-500 text-sm mt-1">{errors.age.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Gender *
                </label>
                <select
                  {...register('gender', { required: 'Gender is required' })}
                  className="select-field"
                >
                  <option value="">Select gender</option>
                  <option value={Gender.MALE}>Male</option>
                  <option value={Gender.FEMALE}>Female</option>
                </select>
                {errors.gender && (
                  <p className="text-red-500 text-sm mt-1">{errors.gender.message}</p>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <MapPin className="inline h-4 w-4 mr-1" />
                  City *
                </label>
                <input
                  type="text"
                  {...register('city', { required: 'City is required' })}
                  className="input-field"
                  placeholder="Your current city"
                />
                {errors.city && (
                  <p className="text-red-500 text-sm mt-1">{errors.city.message}</p>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Brief Introduction
                </label>
                <textarea
                  {...register('bio')}
                  rows={3}
                  className="input-field resize-none"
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
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Willing to Relocate? *
                </label>
                <select
                  {...register('willingToRelocate', { required: 'Relocation preference is required' })}
                  className="select-field"
                >
                  <option value="">Select preference</option>
                  <option value={RelocatePreference.YES}>Yes, anywhere</option>
                  <option value={RelocatePreference.WITHIN_COUNTRY}>Within my country</option>
                  <option value={RelocatePreference.WITHIN_CITY}>Within my city only</option>
                  <option value={RelocatePreference.NO}>No, I cannot relocate</option>
                </select>
                {errors.willingToRelocate && (
                  <p className="text-red-500 text-sm mt-1">{errors.willingToRelocate.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Prayer Frequency *
                </label>
                <select
                  {...register('prayerFrequency', { required: 'Prayer frequency is required' })}
                  className="select-field"
                >
                  <option value="">Select frequency</option>
                  <option value={PrayerFrequency.FIVE_TIMES_DAILY}>5 times daily</option>
                  <option value={PrayerFrequency.REGULARLY}>Regularly</option>
                  <option value={PrayerFrequency.SOMETIMES}>Sometimes</option>
                  <option value={PrayerFrequency.RARELY}>Rarely</option>
                </select>
                {errors.prayerFrequency && (
                  <p className="text-red-500 text-sm mt-1">{errors.prayerFrequency.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  View on Hijab *
                </label>
                <select
                  {...register('hijabView', { required: 'Hijab view is required' })}
                  className="select-field"
                >
                  <option value="">Select view</option>
                  <option value={HijabView.OBLIGATORY}>Obligatory</option>
                  <option value={HijabView.RECOMMENDED}>Recommended</option>
                  <option value={HijabView.PERSONAL_CHOICE}>Personal choice</option>
                  <option value={HijabView.UNIMPORTANT}>Unimportant</option>
                </select>
                {errors.hijabView && (
                  <p className="text-red-500 text-sm mt-1">{errors.hijabView.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <BookOpen className="inline h-4 w-4 mr-1" />
                  Education Level *
                </label>
                <select
                  {...register('educationLevel', { required: 'Education level is required' })}
                  className="select-field"
                >
                  <option value="">Select education level</option>
                  <option value={EducationLevel.HIGH_SCHOOL}>High School</option>
                  <option value={EducationLevel.BACHELORS}>Bachelor's Degree</option>
                  <option value={EducationLevel.MASTERS}>Master's Degree</option>
                  <option value={EducationLevel.PHD}>PhD</option>
                  <option value={EducationLevel.VOCATIONAL}>Vocational Training</option>
                  <option value={EducationLevel.OTHER}>Other</option>
                </select>
                {errors.educationLevel && (
                  <p className="text-red-500 text-sm mt-1">{errors.educationLevel.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  View on Smoking *
                </label>
                <select
                  {...register('smokingView', { required: 'Smoking view is required' })}
                  className="select-field"
                >
                  <option value="">Select view</option>
                  <option value={SmokingView.NEVER}>Never acceptable</option>
                  <option value={SmokingView.SOCIALLY}>Socially acceptable</option>
                  <option value={SmokingView.REGULARLY}>No preference</option>
                  <option value={SmokingView.NO_PREFERENCE}>No strong preference</option>
                </select>
                {errors.smokingView && (
                  <p className="text-red-500 text-sm mt-1">{errors.smokingView.message}</p>
                )}
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Baby className="inline h-4 w-4 mr-1" />
                    Do you have children? *
                  </label>
                  <select
                    {...register('hasChildren', { required: 'This field is required' })}
                    className="select-field"
                  >
                    <option value="">Select option</option>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                  {errors.hasChildren && (
                    <p className="text-red-500 text-sm mt-1">{errors.hasChildren.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Home className="inline h-4 w-4 mr-1" />
                    Do you want children? *
                  </label>
                  <select
                    {...register('wantsChildren', { required: 'This field is required' })}
                    className="select-field"
                  >
                    <option value="">Select option</option>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                  {errors.wantsChildren && (
                    <p className="text-red-500 text-sm mt-1">{errors.wantsChildren.message}</p>
                  )}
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
