'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Key } from 'lucide-react';
import { apiFetchClient } from '@/lib/net/apiFetch.client';
import { VerifyAccessResponseSchema } from '@/contracts/access';
import { AccessErrorCopy } from '@/ui/errors';
import { FLAGS } from '@/config/flags';
import { verifyAccess } from '@/lib/client/api';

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
      if (!FLAGS.NEW_ACCESS_FLOW) {
        const res = await verifyAccess(code);
        if (!res.ok) {
          setError(AccessErrorCopy[res.errorCode ?? 'server_error'] ?? AccessErrorCopy.server_error);
          return;
        }
        router.push(res.next === 'collect_contact' ? '/onboarding/contact' : '/dashboard');
        return;
      }
      const res = await apiFetchClient('/api/access/verify', {
        method: 'POST',
        body: { code },
      });
      const json = await res.json();
      const parsed = VerifyAccessResponseSchema.safeParse(json);
      if (!parsed.success || !parsed.data.ok) {
        const errCode = parsed.success ? parsed.data.errorCode : 'server_error';
        setError(AccessErrorCopy[errCode ?? 'server_error'] ?? AccessErrorCopy.server_error);
        return;
      }
      router.push(parsed.data.next === 'collect_contact' ? '/onboarding/contact' : '/dashboard');
    } catch {
      setError(AccessErrorCopy.server_error);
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
