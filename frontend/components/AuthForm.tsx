'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Key } from 'lucide-react';
import { apiPost } from '@/lib/net/apiFetch.client';
import { VerifyAccessResponseSchema, type VerifyAccessResponse, type VerifyAccessNext } from '@/contracts/access';
import { getErrorMessage } from '@/lib/ui/errorMap';
import { logger } from '@/lib/logging';
import { FLAGS } from '@/config/flags';
import { verifyAccess } from '@/lib/client/api';

type RouteMap = Record<VerifyAccessNext, string>;

export function AuthForm() {
  const [code, setCode] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      if (!FLAGS.NEW_ACCESS_FLOW) {
        logger.userAction('access_code_verification_started');
        const res = await verifyAccess(code);
        if (!res.ok) {
          const errorMessage = getErrorMessage(res.errorCode ?? 'server_error');
          setError(errorMessage);
          logger.warn('Access code verification failed (legacy flow)', {
            meta: { errorCode: res.errorCode }
          });
          return;
        }
        const routeMap: RouteMap = {
          collect_contact: '/onboarding/contact',
          phase1: '/onboarding/phase1',
          phase2: '/onboarding/phase2',
          dashboard: '/dashboard'
        };
        logger.info('Access code verification successful (legacy flow)', {
          meta: { next: res.next }
        });
        router.push(routeMap[res.next] ?? '/dashboard');
        return;
      }
      
      logger.userAction('access_code_verification_started');
      const normalizedCode = code.trim().toLowerCase();
      
      const response = await apiPost<{ code: string }, VerifyAccessResponse>(
        '/api/access/verify',
        { code: normalizedCode },
        VerifyAccessResponseSchema
      );
      
      if (!response.ok) {
        const errorMessage = getErrorMessage(response.errorCode ?? 'server_error');
        setError(errorMessage);
        logger.warn('Access code verification failed', {
          meta: { 
            errorCode: response.errorCode,
            traceId: response.traceId
          }
        });
        return;
      }
      
      const routeMap: RouteMap = {
        collect_contact: '/onboarding/contact',
        phase1: '/onboarding/phase1',
        phase2: '/onboarding/phase2',
        dashboard: '/dashboard'
      };
      
      logger.info('Access code verification successful', {
        meta: {
          next: response.next,
          traceId: response.traceId
        }
      });
      
      router.push(routeMap[response.next] ?? '/dashboard');
    } catch (error: unknown) {
      const errorMessage = getErrorMessage('network_error');
      setError(errorMessage);
      logger.error('Access code verification network error', {}, error instanceof Error ? error : new Error(String(error)));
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
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCode(e.target.value)}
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