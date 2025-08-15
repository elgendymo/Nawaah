'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api';
import { AuthForm } from '@/components/AuthForm';
import { Hero } from '@/components/Hero';

export default function HomePage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    // Check if user is already authenticated
    const checkAuth = async () => {
      try {
        // Check if user is authenticated
        const isAuth = await apiClient.isAuthenticated();
        if (isAuth) {
          const profileStatus = await apiClient.getProfileStatus();
          setIsAuthenticated(true);

          // Redirect based on profile completion status
          if (!profileStatus.hasProfile) {
            router.push('/profile/setup');
          } else if (!profileStatus.isComplete) {
            router.push('/profile/complete');
          } else {
            router.push('/dashboard');
          }
        } else {
          // No valid authentication, user is not authenticated
          setIsAuthenticated(false);
        }
      } catch (error: unknown) {
        // Authentication failed - clear any invalid tokens
        console.log('Authentication check failed:', error);
        await apiClient.logout(); // This will clear the invalid token
        setIsAuthenticated(false);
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
    <main className="container mx-auto px-4 py-8">
      <Hero />
      <AuthForm />
    </main>
  );
}
