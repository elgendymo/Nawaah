'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Key } from 'lucide-react';
import { type VerifyAccessNext } from '@/contracts/access';
import { getErrorMessage } from '@/lib/ui/errorMap';
import { logger } from '@/lib/logging';
import { FLAGS } from '@/config/flags';
import { verifyAccess, getProfileStatus } from '@/lib/client/api';
import { IslamicCard } from '@/components/ui/IslamicCard';
import { IslamicButton } from '@/components/ui/IslamicButton';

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
    
    // Normalize access code to lowercase before submit
    const normalizedCode = code.trim().toLowerCase();
    
    try {
      if (!FLAGS.NEW_ACCESS_FLOW) {
        logger.userAction('access_code_verification_started');
        const res = await verifyAccess(normalizedCode);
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
      console.info('[AuthForm] submit.start', { codePreview: normalizedCode?.slice(0, 3) });
      const res = await verifyAccess(normalizedCode);
      console.info('[AuthForm] verifyAccess.res', res);
      if (!res.ok) {
        const errorMessage = getErrorMessage(res.errorCode ?? 'server_error');
        setError(errorMessage);
        logger.warn('Access code verification failed', {
          meta: { errorCode: res.errorCode, traceId: res.traceId }
        });
        return;
      }

      if (res.authToken) {
        try {
          localStorage.setItem('auth_token', res.authToken);
        } catch (e) {
          console.warn('[AuthForm] localStorage.setItem failed', e);
        }
        // Bridge to SSR: set an HttpOnly cookie so server routes can authorize
        try {
          await fetch('/api/auth/session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: res.authToken }),
            credentials: 'include',
          });
        } catch (e) {
          console.warn('[AuthForm] /api/auth/session failed', e);
        }
      } else {
        console.warn('[AuthForm] missing authToken from verifyAccess');
      }

      const st = await getProfileStatus();
      console.info('[AuthForm] status.res', st);
      if (st?.ok) {
        const next = st.next;
        if (next === 'collect_contact') return router.push('/onboarding/contact');
        if (next === 'phase1') return router.push('/onboarding/phase1');
        if (next === 'phase2') return router.push('/onboarding/phase2');
        if (next === 'dashboard') return router.push('/dashboard');
      }

      if (res.next) {
        const n = res.next;
        return router.push(
          n === 'collect_contact' ? '/onboarding/contact' :
          n === 'phase1' ? '/onboarding/phase1' :
          n === 'phase2' ? '/onboarding/phase2' : '/dashboard'
        );
      }

      setError('We are having trouble reaching the server. Please retry.');
    } catch (error: unknown) {
      const errorMessage = getErrorMessage('network_error');
      setError(errorMessage);
      console.error('[AuthForm] submit.error', error);
      logger.error('Access code verification network error', {}, error instanceof Error ? error : new Error(String(error)));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="max-w-md mx-auto">
      <IslamicCard variant="elevated" pattern="subtle" className="hover-glow">
        <div className="text-center mb-6">
          <div className="bg-emerald-100 p-4 rounded-full w-20 h-20 mx-auto mb-4 flex items-center justify-center islamic-card-glow">
            <Key className="h-10 w-10 text-emerald-600" />
          </div>
          <h2 className="text-2xl font-heading text-gray-900 mb-2">Welcome to Nawaah</h2>
          <p className="text-emerald-600 font-arabic text-lg mb-3">أهلاً وسهلاً</p>
          <p className="text-gray-600 leading-relaxed">
            Enter your access key to begin your journey of finding meaningful connections. 
            We&apos;ll guide you through a respectful, Shariah-compliant process.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="auth-access-key" className="block text-sm font-medium text-gray-700 mb-2">
              Access Key
            </label>
            <input
              id="auth-access-key"
              type="text"
              value={code}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCode(e.target.value)}
              className="input-field focus-islamic"
              placeholder="Enter your access key"
              required
              autoComplete="off"
              aria-describedby={error ? 'access-error' : undefined}
            />
          </div>

          {error && (
            <div 
              id="access-error"
              role="alert"
              className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm"
            >
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {error}
              </div>
            </div>
          )}

          <IslamicButton
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isLoading}
            loadingText="Verifying your access..."
            leftIcon={<Key className="h-5 w-5" />}
          >
            Begin Your Journey
          </IslamicButton>
        </form>

        <div className="mt-6 pt-6 border-t border-emerald-100">
          <p className="text-xs text-gray-500 text-center leading-relaxed">
            By continuing, you agree to our community guidelines and privacy policy. 
            Your information is kept secure and private according to Islamic principles.
          </p>
        </div>
      </IslamicCard>
    </section>
  );
}