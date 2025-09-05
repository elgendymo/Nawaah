'use client';

import { useRouter } from 'next/navigation';
import { useState, useCallback, useRef, useEffect } from 'react';
import { AlertTriangle, LogOut, Shield } from 'lucide-react';
import { apiFetchClient } from '@/lib/net/apiFetch.client';

interface SuspendedScreenProps {
  /** Optional trace ID for debugging purposes */
  traceId?: string;
  /** Suspension reason if available */
  reason?: string;
  /** Contact information for support */
  contactEmail?: string;
  /** Custom message from community manager */
  customMessage?: string;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Suspended screen component for users whose accounts have been suspended
 * Provides clear messaging, secure sign-out functionality, and support contact information
 */
export function SuspendedScreen({ 
  traceId, 
  reason, 
  contactEmail = 'support@nawaah.com',
  customMessage,
  className = ''
}: SuspendedScreenProps) {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  /**
   * Sanitizes text content to prevent XSS attacks
   * Removes potentially dangerous HTML and scripts
   */
  const sanitizeText = useCallback((text: string): string => {
    // Remove HTML tags and decode entities safely
    return text.replace(/<[^>]*>/g, '').trim();
  }, []);

  /**
   * Handles secure sign out with proper error handling and loading states
   * Uses AbortController to prevent memory leaks
   */
  const handleSignOut = useCallback(async () => {
    if (isSigningOut) return;

    // Create AbortController for this request
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsSigningOut(true);
    setSignOutError(null);

    try {
      // Attempt to sign out via API
      await apiFetchClient('/api/auth/logout', { 
        method: 'POST',
        signal: controller.signal
      });
      
      if (controller.signal.aborted) return;
      
      // Clear local storage as backup
      try {
        localStorage.removeItem('auth_token');
      } catch (err) {
        console.warn('[SuspendedScreen] localStorage cleanup failed', err);
      }
      
      // Clear HTTP-only cookies
      document.cookie = 'auth_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      
      // Navigate to login page
      router.push('/login');
      
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      
      console.error('[SuspendedScreen] Sign out error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to sign out';
      setSignOutError(errorMessage);
      
      // Still attempt to navigate as fallback
      setTimeout(() => {
        if (!controller.signal.aborted) {
          router.push('/login');
        }
      }, 2000);
      
    } finally {
      if (!controller.signal.aborted) {
        setIsSigningOut(false);
      }
    }
  }, [router, isSigningOut]);

  /**
   * Keyboard event handler for enhanced accessibility
   */
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && signOutError) {
      setSignOutError(null);
      buttonRef.current?.focus();
    } else if (e.key === 'Enter' && e.currentTarget === buttonRef.current) {
      handleSignOut();
    }
  }, [signOutError, handleSignOut]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  // Sanitize props to prevent XSS
  const safeTraceId = traceId ? sanitizeText(traceId) : null;
  const safeReason = reason ? sanitizeText(reason) : null;
  const safeCustomMessage = customMessage ? sanitizeText(customMessage) : null;
  const safeContactEmail = contactEmail ? sanitizeText(contactEmail) : 'support@nawaah.com';

  const containerClasses = [
    'min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-6 bg-gradient-to-br from-red-50 to-orange-50',
    className
  ].filter(Boolean).join(' ');

  return (
    <div 
      className={containerClasses}
      role="main"
      aria-labelledby="suspension-heading"
      onKeyDown={handleKeyDown}
    >
      {/* Icon */}
      <div 
        className="bg-red-100 p-6 rounded-full w-24 h-24 flex items-center justify-center mb-4"
        role="img"
        aria-label="Account suspension alert"
      >
        <Shield className="h-12 w-12 text-red-600" aria-hidden="true" />
      </div>

      {/* Title */}
      <h1 
        id="suspension-heading"
        className="text-3xl font-bold text-gray-900 mb-2 max-w-2xl"
        role="heading"
        aria-level={1}
      >
        Account Suspended
      </h1>

      {/* Main Message */}
      <div className="max-w-xl space-y-4">
        <div 
          className="bg-red-50 border border-red-200 rounded-lg p-4"
          role="alert"
          aria-live="polite"
        >
          <div className="flex items-start space-x-3">
            <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
            <div className="text-left">
              <p className="text-red-800 font-medium mb-2">
                Your account has been suspended by your community manager.
              </p>
              
              {safeCustomMessage && (
                <p className="text-red-700 text-sm mb-2">
                  <strong>Message:</strong> {safeCustomMessage}
                </p>
              )}
              
              {safeReason && (
                <p className="text-red-700 text-sm mb-2">
                  <strong>Reason:</strong> {safeReason}
                </p>
              )}
              
              <p className="text-red-700 text-sm">
                Please contact your community manager or our support team for more information.
              </p>
            </div>
          </div>
        </div>

        {/* Contact Information */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-left">
          <h2 className="font-semibold text-blue-900 mb-2 flex items-center">
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Need Help?
          </h2>
          <p className="text-blue-800 text-sm mb-2">
            If you believe this suspension is in error or need clarification:
          </p>
          <a 
            href={`mailto:${safeContactEmail}?subject=Account Suspension Inquiry${safeTraceId ? `&body=Trace ID: ${safeTraceId}` : ''}`}
            className="text-blue-600 hover:text-blue-800 underline text-sm font-medium"
            aria-label={`Contact support at ${safeContactEmail}`}
          >
            ✉️ {safeContactEmail}
          </a>
        </div>
      </div>

      {/* Error Message */}
      {signOutError && (
        <div 
          role="alert"
          aria-live="assertive"
          className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg max-w-md"
        >
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 text-red-600" aria-hidden="true" />
            <span>⚠️ Sign out failed: {signOutError}</span>
          </div>
          <p className="text-xs mt-1">Redirecting to login page...</p>
        </div>
      )}

      {/* Sign Out Button */}
      <button
        ref={buttonRef}
        onClick={handleSignOut}
        disabled={isSigningOut}
        className="btn-primary mt-6 px-8 py-3 text-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-all duration-200 shadow-lg hover:shadow-xl"
        aria-label="Sign out of your account"
        aria-describedby="signout-help"
      >
        {isSigningOut ? (
          <span className="flex items-center space-x-2">
            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span>Signing out...</span>
          </span>
        ) : (
          <span className="flex items-center space-x-2">
            <LogOut className="h-5 w-5" aria-hidden="true" />
            <span>Sign Out</span>
          </span>
        )}
      </button>
      
      <div id="signout-help" className="sr-only">
        Click to sign out and return to the login page
      </div>

      {/* Trace ID */}
      {safeTraceId && (
        <details className="mt-6 max-w-md">
          <summary className="cursor-pointer text-xs text-gray-500 hover:text-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-400 rounded px-2 py-1">
            Technical Details
          </summary>
          <div className="mt-2 p-3 bg-gray-50 rounded border text-xs text-gray-600 font-mono">
            <p><strong>Trace ID:</strong> {safeTraceId}</p>
            <p><strong>Timestamp:</strong> {new Date().toISOString()}</p>
          </div>
        </details>
      )}
      
      {/* Screen reader announcements */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {isSigningOut && 'Signing out, please wait'}
        {signOutError && `Error: ${signOutError}. Press Escape to dismiss.`}
      </div>
    </div>
  );
}

SuspendedScreen.displayName = 'SuspendedScreen';

export default SuspendedScreen;

// Type exports for external use
export type { SuspendedScreenProps };