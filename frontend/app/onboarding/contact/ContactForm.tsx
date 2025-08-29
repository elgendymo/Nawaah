'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetchClient } from '@/lib/net/apiFetch.client';
import { ContactUpsertResponseSchema } from '@/contracts/contact';
import { AccessErrorCopy } from '@/ui/errors';
import { FLAGS } from '@/config/flags';
import { saveContact } from '@/lib/client/api';

export default function ContactForm() {
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      if (!FLAGS.NEW_ACCESS_FLOW) {
        const res = await saveContact({ email, phone });
        if (!res.ok) {
          setError(AccessErrorCopy[res.errorCode ?? 'server_error'] ?? AccessErrorCopy.server_error);
          setIsLoading(false);
          return;
        }
        router.push('/onboarding/phase1');
        return;
      }
      const res = await apiFetchClient('/api/onboarding/contact', {
        method: 'POST',
        body: { email, phone },
      });
      const json = await res.json();
      const parsed = ContactUpsertResponseSchema.safeParse(json);
      if (!parsed.success || !parsed.data.ok) {
        const errCode = parsed.success ? parsed.data.errorCode : 'server_error';
        setError(AccessErrorCopy[errCode ?? 'server_error'] ?? AccessErrorCopy.server_error);
        setIsLoading(false);
        return;
      }
      const routeMap = {
        collect_contact: '/onboarding/contact',
        phase1: '/onboarding/phase1',
        phase2: '/onboarding/phase2',
        dashboard: '/dashboard'
      };
      router.push(routeMap[parsed.data.next as keyof typeof routeMap] || '/onboarding/phase1');
    } catch {
      setError(AccessErrorCopy.server_error);
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="card space-y-4 max-w-md mx-auto">
      <div className="text-center mb-4">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Contact details</h1>
        <p className="text-gray-600 text-sm">
          Used only for communication about your matches. No marketing. Optional phone helps organizers reach you faster.
        </p>
      </div>
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
          Email *
        </label>
        <input
          id="email"
          type="email"
          required
          className="input-field"
          value={email}
          onChange={e => setEmail(e.target.value)}
          aria-describedby={error ? 'contact-error' : undefined}
        />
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
          onChange={e => setPhone(e.target.value)}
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
