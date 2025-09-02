'use client';

import { useRouter } from 'next/navigation';
import { apiFetchClient } from '@/lib/net/apiFetch.client';

interface Props {
  traceId?: string;
}

export function SuspendedScreen({ traceId }: Props) {
  const router = useRouter();

  const handleSignOut = async () => {
    try {
      await apiFetchClient('/api/auth/logout', { method: 'POST' });
    } catch (error) {
    }
    router.push('/login');
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-4">
      <h1 className="text-2xl font-bold">Your account is suspended by your community manager.</h1>
      <button onClick={handleSignOut} className="btn-primary mt-4">
        Sign out
      </button>
      {traceId && (
        <p className="mt-2 text-xs text-gray-500">Trace: {traceId}</p>
      )}
    </div>
  );
}

