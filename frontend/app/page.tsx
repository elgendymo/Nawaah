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
          setIsAuthenticated(true);
          
          // Check profile status
          const profileResponse = await apiFetchClient('/api/profile/status');
          if (profileResponse.ok) {
            const profileStatus = await profileResponse.json();
            
            // Redirect based on profile completion status
            if (!profileStatus.hasProfile) {
              router.push('/onboarding/contact');
            } else if (!profileStatus.isComplete) {
              router.push('/onboarding/phase2');
            } else {
              router.push('/dashboard');
            }
          } else {
            // Default to onboarding if we can't get profile status
            router.push('/onboarding/contact');
          }
        } else {
          // No valid authentication, user is not authenticated
          setIsAuthenticated(false);
        }
      } catch (error: unknown) {
        // Check if this is a specific auth error that might be recoverable
        const errorMessage = error instanceof Error ? error.message : String(error);

        // If it's a profile-related error but user is authenticated, try to handle gracefully
        if (errorMessage.includes('profile') || errorMessage.includes('incomplete')) {
          try {
            // Try to get auth status one more time
            const authRetry = await apiFetchClient('/api/me');
            if (authRetry.ok) {
              setIsAuthenticated(true);
              // Default to onboarding if we can't determine status
              router.push('/onboarding/contact');
              return;
            }
          } catch (secondError) {
            console.log('Secondary auth check failed:', secondError);
          }
        }

        // Authentication failed - clear any invalid tokens
        console.log('Authentication check failed:', error);
        try {
          await apiFetchClient('/api/auth/logout', { method: 'POST' }); // This will clear the invalid token
        } catch (logoutError) {
          console.log('Logout during error handling failed:', logoutError);
        }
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
