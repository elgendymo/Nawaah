'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { saveContact } from '@/lib/client/api';

export default function ContactPage() {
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
      const res = await saveContact({ email, phone });
      if (!res.ok) {
        setError(
          res.errorCode === 'network_error'
            ? 'We\u2019re having trouble reaching the server. Please retry.'
            : 'Failed to save contact'
        );
        setIsLoading(false);
        return;
      }
      router.push('/dashboard');
    } catch {
      setError('We\u2019re having trouble reaching the server. Please retry.');
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-green-50 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Contact details</h1>
          <p className="text-gray-600 text-sm">
            Used only for communication about your matches. No marketing. Optional phone helps organizers reach you faster.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="card space-y-4">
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
              {isLoading ? 'Saving...' : 'Save & Continue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
