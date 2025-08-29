'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Key } from 'lucide-react';
import { verifyAccess } from '@/lib/client/api';
import { VerifyAccessResult } from '@/lib/api/types';

export function AuthForm() {
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      const res: VerifyAccessResult = await verifyAccess(code);
      if (!res.ok) {
        setError(
          res.errorCode === 'network_error'
            ? 'We\u2019re having trouble reaching the server. Please retry.'
            : ''
        );
        return;
      }
      switch (res.next) {
        case 'collect_contact':
          router.push('/onboarding/contact');
          return;
        case 'enter_email':
          router.push('/onboarding/email');
          return;
        case 'check_email':
          router.push('/onboarding/check-email');
          return;
        case 'dashboard':
          router.push('/dashboard');
          return;
        default: {
          const _exhaustive: never = res as never;
          console.warn('Unknown next state', _exhaustive);
          router.push('/dashboard');
          return;
        }
      }
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="max-w-md mx-auto">
      <div className="card">
        <div className="text-center mb-6">
          <div className="bg-emerald-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
            <Key className="h-8 w-8 text-emerald-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900">Enter Access Key</h2>
          <p className="text-gray-600 mt-2">
            Use your access key to sign in. We'll ask for your contact info the first time for communication only.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Access Key</label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="input-field"
              placeholder="Enter your access key"
            />
          </div>
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
          )}
          <button type="submit" disabled={isLoading} className="btn-primary w-full disabled:opacity-50">
            {isLoading ? 'Please wait...' : 'Continue'}
          </button>
        </form>
      </div>
    </section>
  );
}

