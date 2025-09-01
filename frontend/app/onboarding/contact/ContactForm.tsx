'use client';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { apiPost } from '@/lib/net/apiFetch.client';
import { ContactUpsertResponseSchema, type ContactUpsertResponse, type ContactUpsertRequest } from '@/contracts/contact';
import { type VerifyAccessNext } from '@/contracts/access';
import { getErrorMessage } from '@/lib/ui/errorMap';
import { FLAGS } from '@/config/flags';
import { saveContact } from '@/lib/client/api';

type RouteMap = Record<VerifyAccessNext, string>;

export default function ContactForm() {
  const [email, setEmail] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [emailError, setEmailError] = useState<boolean>(false);
  const router = useRouter();

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      if (!FLAGS.NEW_ACCESS_FLOW) {
        const res = await saveContact({ email: email || undefined, phone: phone || undefined });
        if (!res.ok) {
          setError(getErrorMessage(res.errorCode ?? 'server_error'));
          setIsLoading(false);
          return;
        }
        router.push('/onboarding/phase1');
        return;
      }
      if (email && emailError) {
        setIsLoading(false);
        return;
      }

      const response = await apiPost<ContactUpsertRequest, ContactUpsertResponse>(
        '/api/onboarding/contact',
        { email: email || undefined, phone: phone || undefined },
        ContactUpsertResponseSchema
      );
      
      if (!response.ok) {
        setError(getErrorMessage(response.errorCode ?? 'server_error'));
        setIsLoading(false);
        return;
      }
      
      const routeMap: RouteMap = {
        collect_contact: '/onboarding/contact',
        phase1: '/onboarding/phase1',
        phase2: '/onboarding/phase2',
        dashboard: '/dashboard'
      };
      router.push(routeMap[response.next] ?? '/onboarding/phase1');
    } catch (error: unknown) {
      let errorMessage = getErrorMessage('contact_save_failed');
      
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
    <form onSubmit={handleSubmit} className="card space-y-4 max-w-md mx-auto">
      <div className="text-center mb-4">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Stay in touch</h1>
        <p className="text-gray-600 text-sm">
          We'll use your email or phone only to keep you updated on your progress.
        </p>
      </div>
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
          Email (optional)
        </label>
        <input
          id="email"
          type="email"
          className={`input-field ${emailError ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : ''}`}
          value={email}
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            const value = e.target.value;
            setEmail(value);
            if (value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
              setEmailError(false);
            } else {
              setEmailError(true);
            }
          }}
          aria-invalid={emailError}
          aria-describedby={error ? 'contact-error' : undefined}
        />
        {emailError && (
          <p className="mt-2 text-sm text-red-600" role="alert">
            Please enter a valid email address.
          </p>
        )}
      </div>
      <div>
        <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-2">
          Phone (optional)
        </label>
        <input
          id="phone"
          type="tel"
          className="input-field"
          value={phone}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setPhone(e.target.value)}
        />
      </div>
      {error && (
        <div
          id="contact-error"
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
          Skip
        </button>
        <button
          type="submit"
          className="btn-primary w-full disabled:opacity-50"
          disabled={isLoading}
        >
          {isLoading ? 'Saving...' : 'Save & Continue'}
        </button>
      </div>
    </form>
  );
}
