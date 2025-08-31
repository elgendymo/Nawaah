'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiPost } from '@/lib/net/apiFetch.client';
import { Phase1ProfileRequestSchema, Phase1ProfileResponseSchema, type Phase1ProfileRequest, type Phase1ProfileResponse } from '@/contracts/profile';
import { getErrorMessage } from '@/lib/ui/errorMap';

type RouteMap = Record<'phase1' | 'phase2' | 'dashboard', string>;

export default function Phase1Form() {
  const [firstName, setFirstName] = useState<string>('');
  const [lastName, setLastName] = useState<string>('');
  const [age, setAge] = useState<string>('');
  const [city, setCity] = useState<string>('');
  const [gender, setGender] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    
    try {
      // Validate gender as enum type
      if (!['male', 'female', 'other'].includes(gender)) {
        setError('Please select a valid gender');
        setIsLoading(false);
        return;
      }
      
      const requestData: Phase1ProfileRequest = {
        first_name: firstName,
        last_name: lastName,
        age: parseInt(age, 10),
        city,
        gender: gender as 'male' | 'female' | 'other',
      };
      
      // Validate request data
      const validationResult = Phase1ProfileRequestSchema.safeParse(requestData);
      if (!validationResult.success) {
        setError(getErrorMessage('invalid_input'));
        setIsLoading(false);
        return;
      }
      
      const response = await apiPost<Phase1ProfileRequest, Phase1ProfileResponse>(
        '/api/profile/phase1',
        requestData,
        Phase1ProfileResponseSchema
      );

      if (!response.ok) {
        setError(getErrorMessage(response.errorCode ?? 'phase1_save_failed'));
        setIsLoading(false);
        return;
      }
      
      const routeMap: RouteMap = {
        phase1: '/onboarding/phase1',
        phase2: '/onboarding/phase2',
        dashboard: '/dashboard'
      };

      router.push(routeMap[response.next] ?? '/onboarding/phase2');
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : getErrorMessage('phase1_save_failed');
      setError(errorMessage);
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="card space-y-4 max-w-md mx-auto">
      <div className="text-center mb-4">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Core Information</h1>
        <p className="text-gray-600 text-sm">
          Let's start with some basic information about you.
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