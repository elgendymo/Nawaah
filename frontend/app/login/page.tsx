'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { verifyAccess } from '@/lib/client/api';

export default function LoginPage() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    const res = await verifyAccess(code);
    if (!res.ok) {
      setError(
        res.errorCode === 'network_error'
          ? 'We\u2019re having trouble reaching the server. Please retry.'
          : 'Invalid code'
      );
      setIsLoading(false);
      return;
    }
    switch (res.next) {
      case 'collect_contact':
      case 'enter_email':
      case 'check_email':
        router.push('/onboarding/contact');
        break;
      case 'dashboard':
      default:
        router.push('/dashboard');
        break;
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-green-50 px-4">
      <form onSubmit={handleSubmit} className="card w-full max-w-md space-y-4">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Enter your access code</h1>
          <p className="text-gray-600 text-sm">
            Your email/phone are used only for organizer communications. No marketing.
          </p>
        </div>
        <div>
          <label htmlFor="code" className="block text-sm font-medium text-gray-700 mb-2">
            Access Code
          </label>
          <input
            id="code"
            className="input-field"
            value={code}
            onChange={e => setCode(e.target.value)}
            placeholder="e.g. 1a2b3c4d5e"
            required
            aria-describedby={error ? 'login-error' : undefined}
          />
        </div>
        {error && (
          <div
            id="login-error"
            role="alert"
            className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm"
          >
            {error}
          </div>
        )}
        <button
          type="submit"
          className="btn-primary w-full disabled:opacity-50"
          disabled={isLoading}
        >
          {isLoading ? 'Verifying...' : 'Continue'}
        </button>
      </form>
    </div>
  );
}
