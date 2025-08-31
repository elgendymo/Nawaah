'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { apiFetchClient } from '@/lib/net/apiFetch.client';
import { AuthForm } from '@/components/AuthForm';
import { Hero } from '@/components/Hero';
import { Header } from '@/components/Header';
import { Footer } from '@/components/layout/Footer';
import { IslamicBackground } from '@/components/ui/IslamicPatterns';
import { InViewAnimation } from '@/components/ui/IslamicAnimations';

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
      <IslamicBackground pattern="arabesque" className="min-h-screen">
        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
        </div>
      </IslamicBackground>
    );
  }

  if (isAuthenticated) {
    return (
      <IslamicBackground pattern="arabesque" className="min-h-screen">
        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
        </div>
      </IslamicBackground>
    );
  }

  return (
    <IslamicBackground pattern="arabesque" className="min-h-screen">
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1 container mx-auto px-4 py-8">
          <InViewAnimation animation="fadeIn">
            <Hero />
          </InViewAnimation>
          
          {authError && (
            <InViewAnimation animation="slideUp" delay={200}>
              <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg max-w-md mx-auto">
                <p className="text-amber-800 text-sm">{authError}</p>
              </div>
            </InViewAnimation>
          )}
          
          <InViewAnimation animation="slideUp" delay={300}>
            <AuthForm />
          </InViewAnimation>
        </main>
        <Footer />
      </div>
    </IslamicBackground>
  );
}
