'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { apiFetchClient } from '@/lib/net/apiFetch.client';
import { AuthForm } from '@/components/AuthForm';
import { Hero } from '@/components/Hero';
import { Header } from '@/components/Header';

export default function HomePage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    // Check if user is already authenticated
    const checkAuth = async () => {
      try {
        // Check if user is authenticated
        const authResponse = await apiFetchClient('/api/me');
        if (authResponse.ok) {
          const profileResponse = await apiFetchClient('/api/profile/status');
          if (profileResponse.ok) {
            const profileStatus = await profileResponse.json();
            setIsAuthenticated(true);

            // Redirect based on profile completion status
            if (!profileStatus.hasProfile || !profileStatus.name) {
              router.push('/onboarding/phase1');
            } else if (!profileStatus.isComplete) {
              router.push('/onboarding/phase2');
            } else {
              router.push('/dashboard');
            }
          } else {
            // Profile check failed, assume needs phase1
            setIsAuthenticated(true);
            router.push('/onboarding/phase1');
          }
        } else {
          // No valid authentication
          setIsAuthenticated(false);
        }
      } catch (error: unknown) {
        console.log('Authentication check failed:', error);
        setIsAuthenticated(false);
        setAuthError('Authentication session expired. Please sign in again.');
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, [router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  if (isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <>
      <Header />
      <main className="container mx-auto px-4 py-8">
        <Hero />
        {authError && (
          <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="text-amber-800 text-sm">{authError}</p>
          </div>
        )}
        <AuthForm />
      </main>
    </>
  );
}
