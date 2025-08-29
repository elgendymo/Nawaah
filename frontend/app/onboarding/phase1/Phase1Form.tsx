'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetchClient } from '@/lib/net/apiFetch.client';

export default function Phase1Form() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [age, setAge] = useState('');
  const [city, setCity] = useState('');
  const [gender, setGender] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    
    try {
      const response = await apiFetchClient('/api/profile/phase1', {
        method: 'POST',
        body: {
          firstName,
          lastName,
          age: parseInt(age),
          city,
          gender,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to save profile');
      }

      router.push('/onboarding/phase2');
    } catch (error) {
      console.error('Phase1 form error:', error);
      setError(error instanceof Error ? error.message : 'Failed to save your information. Please try again.');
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
          onChange={e => setFirstName(e.target.value)}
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
          onChange={e => setLastName(e.target.value)}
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
          onChange={e => setAge(e.target.value)}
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
          onChange={e => setCity(e.target.value)}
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
          onChange={e => setGender(e.target.value)}
        >
          <option value="">Select gender</option>
          <option value="male">Male</option>
          <option value="female">Female</option>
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