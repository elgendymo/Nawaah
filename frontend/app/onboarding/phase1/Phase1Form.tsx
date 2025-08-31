'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiPost } from '@/lib/net/apiFetch.client';
import { Phase1ProfileRequestSchema, Phase1ProfileResponseSchema, type Phase1ProfileRequest, type Phase1ProfileResponse } from '@/contracts/profile';
import { getErrorMessage } from '@/lib/ui/errorMap';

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
  const router = useRouter();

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
        } else {
          errorMessage = error.message;
        }
      }
      
      setError(errorMessage);
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="card space-y-6 max-w-2xl mx-auto">
      <div className="text-center mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Core Information & Preferences</h1>
        <p className="text-gray-600 text-sm">
          Tell us about yourself and your preferences to help us find compatible matches.
        </p>
      </div>
      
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
        />
      </div>

      <div>
        <label htmlFor="city" className="block text-sm font-medium text-gray-700 mb-2">
          City *
        </label>
        <input
          id="city"
          type="text"
          required
          className="input-field"
          value={city}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCity(e.target.value)}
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

      <div>
        <label htmlFor="bio" className="block text-sm font-medium text-gray-700 mb-2">
          Bio (optional)
        </label>
        <textarea
          id="bio"
          className="input-field"
          rows={3}
          maxLength={500}
          value={bio}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setBio(e.target.value)}
          placeholder="Tell us a bit about yourself..."
        />
      </div>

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
          <option value="">Select option</option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
          <option value="maybe">Maybe</option>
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
          <option value="4_times">4 times daily</option>
          <option value="3_times">3 times daily</option>
          <option value="2_times">2 times daily</option>
          <option value="1_time">1 time daily</option>
          <option value="irregular">Irregular</option>
        </select>
      </div>

      <div>
        <label htmlFor="hijabView" className="block text-sm font-medium text-gray-700 mb-2">
          Hijab View *
        </label>
        <select
          id="hijabView"
          required
          className="input-field"
          value={hijabView}
          onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setHijabView(e.target.value)}
        >
          <option value="">Select view</option>
          <option value="required">Required</option>
          <option value="preferred">Preferred</option>
          <option value="optional">Optional</option>
          <option value="not_required">Not Required</option>
        </select>
      </div>

      <div>
        <label htmlFor="educationLevel" className="block text-sm font-medium text-gray-700 mb-2">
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
          <option value="some_college">Some College</option>
          <option value="bachelors">Bachelor's Degree</option>
          <option value="masters">Master's Degree</option>
          <option value="phd">PhD</option>
          <option value="trade_school">Trade School</option>
        </select>
      </div>

      <div>
        <label htmlFor="smokingView" className="block text-sm font-medium text-gray-700 mb-2">
          Smoking *
        </label>
        <select
          id="smokingView"
          required
          className="input-field"
          value={smokingView}
          onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setSmokingView(e.target.value)}
        >
          <option value="">Select option</option>
          <option value="never">Never</option>
          <option value="rarely">Rarely</option>
          <option value="socially">Socially</option>
          <option value="regularly">Regularly</option>
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="flex items-center space-x-3">
            <input
              type="checkbox"
              checked={hasChildren}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setHasChildren(e.target.checked)}
              className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span className="text-sm font-medium text-gray-700">I have children</span>
          </label>
        </div>
        
        <div>
          <label className="flex items-center space-x-3">
            <input
              type="checkbox"
              checked={wantsChildren}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setWantsChildren(e.target.checked)}
              className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span className="text-sm font-medium text-gray-700">I want children</span>
          </label>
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
          onClick={() => router.push('/dashboard')}
          disabled={isLoading}
        >
          Skip
        </button>
        <button
          type="submit"
          className="btn-primary w-full disabled:opacity-50"
          disabled={isLoading}
        >
          {isLoading ? 'Saving...' : 'Continue to Phase 2'}
        </button>
      </div>
    </form>
  );
}