'use client';

import { LogOut, User, Settings } from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useState, useEffect, useRef, useCallback } from 'react';
import { apiFetchClient } from '@/lib/net/apiFetch.client';

type UserData = {
  name?: string;
  community?: string;
};

type CommunityPoolData = {
  name: string;
};

/**
 * Dashboard header component with user menu, community info, and navigation
 * Handles loading user data with proper accessibility and keyboard navigation
 */
export function DashboardHeader() {
  const [communityPool, setCommunityPool] = useState('');
  const [userName, setUserName] = useState('');
  const [showMenu, setShowMenu] = useState(false);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const abortControllerRef = useRef<AbortController | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  /**
   * Loads user data from multiple endpoints with proper error handling
   * Uses abort controller to prevent memory leaks and stale state updates
   */
  const loadUserData = useCallback(async (signal: AbortSignal) => {
    try {
      // Add small delay to prevent concurrent requests with dashboard
      await new Promise(resolve => setTimeout(resolve, 200));
      
      if (signal.aborted) return;

      const [poolResponse] = await Promise.allSettled([
        apiFetchClient('/api/community/my-pool', { signal }),
        apiFetchClient('/api/profile/status', { signal })
      ]);

      if (signal.aborted) return;

      if (poolResponse.status === 'fulfilled' && poolResponse.value.ok) {
        try {
          const poolData: CommunityPoolData = await poolResponse.value.json();
          setCommunityPool(poolData.name);
        } catch {
          setCommunityPool('Community');
        }
      } else {
        // User-friendly fallback when community data is unavailable
        setCommunityPool('Community');
      }
    } catch (err: any) {
      // Only handle non-abort errors
      if (err?.name !== 'AbortError' && !signal.aborted) {
        setCommunityPool('Unavailable');
        setUserName('User');
      }
    } finally {
      if (!signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  /**
   * Checks authentication and loads user data
   * Handles both /api/me and additional endpoints
   */
  const checkAuthAndLoad = useCallback(async (signal: AbortSignal) => {
    try {
      const response = await apiFetchClient('/api/me', { signal });
      
      if (signal.aborted) return;
      
      if (response.ok) {
        const userData: UserData = await response.json();
        // Use data from /api/me if available
        if (userData.name) {
          setUserName(userData.name);
        }
        if (userData.community) {
          setCommunityPool(userData.community);
        }
        // Load additional data if needed
        await loadUserData(signal);
      } else {
        setUserName('User');
        await loadUserData(signal);
      }
    } catch (error: any) {
      // Only handle non-abort errors
      if (error?.name !== 'AbortError' && !signal.aborted) {
        setCommunityPool('Unavailable');
        setUserName('User');
        setLoading(false);
      }
    }
  }, [loadUserData]);

  useEffect(() => {
    // Create abort controller for this effect
    const controller = new AbortController();
    abortControllerRef.current = controller;
    
    checkAuthAndLoad(controller.signal);
    
    return () => {
      // Cleanup: abort ongoing requests
      controller.abort();
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [checkAuthAndLoad]); // Include checkAuthAndLoad in dependencies

  /**
   * Handles secure logout with proper cleanup
   * Clears both localStorage and HTTP-only cookies
   */
  const handleLogout = useCallback(() => {
    // Clear auth token from both localStorage and cookies
    try {
      localStorage.removeItem('auth_token');
    } catch (err) {
      console.warn('[DashboardHeader] localStorage cleanup failed', err);
    }
    document.cookie = 'auth_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    router.push('/login');
  }, [router]);

  /**
   * Handles keyboard navigation for the dropdown menu
   * Arrow keys, Enter, Escape, and Tab support
   */
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (!showMenu) return;

    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        setShowMenu(false);
        buttonRef.current?.focus();
        break;
      case 'Tab':
        // Allow natural tab navigation but close menu
        setShowMenu(false);
        break;
      case 'ArrowDown':
      case 'ArrowUp':
        e.preventDefault();
        // Focus first/last menu item
        const menuItems = menuRef.current?.querySelectorAll('button');
        if (menuItems && menuItems.length > 0) {
          const targetIndex = e.key === 'ArrowDown' ? 0 : menuItems.length - 1;
          const targetItem = menuItems[targetIndex];
          targetItem?.focus();
        }
        break;
    }
  }, [showMenu]);

  /**
   * Handles keyboard navigation within menu items
   */
  const handleMenuItemKeyDown = useCallback((e: React.KeyboardEvent, action: () => void) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      action();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const menuItems = menuRef.current?.querySelectorAll('button');
      const currentIndex = Array.from(menuItems || []).indexOf(e.currentTarget as HTMLButtonElement);
      if (menuItems && currentIndex !== -1) {
        const nextIndex = e.key === 'ArrowDown' 
          ? (currentIndex + 1) % menuItems.length
          : (currentIndex - 1 + menuItems.length) % menuItems.length;
        const nextItem = menuItems[nextIndex];
        nextItem?.focus();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setShowMenu(false);
      buttonRef.current?.focus();
    }
  }, []);

  /**
   * Closes menu when clicking outside
   */
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (showMenu && menuRef.current && !menuRef.current.contains(event.target as Node) && 
          buttonRef.current && !buttonRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };

    if (showMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showMenu]);

  /**
   * Handles menu toggle with proper focus management
   */
  const toggleMenu = useCallback(() => {
    setShowMenu(prev => !prev);
  }, []);

  return (
    <header className="bg-white/80 backdrop-blur-sm border-b border-emerald-100 sticky top-0 z-50" role="banner">
      <div className="container mx-auto px-4 py-4" onKeyDown={handleKeyDown}>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4" role="group" aria-label="Site branding">
            <div className="flex items-center space-x-3">
              <Image
                src="/assets/photos/nawaah-logo.png"
                alt="Nawaah Logo"
                width={40}
                height={40}
                className="rounded-xl object-contain"
                quality={100}
                priority
              />
              <div>
                <h1 className="text-xl font-bold text-gradient" role="heading" aria-level={1}>Nawaah</h1>
                <p className="text-sm text-emerald-600 font-arabic" lang="ar">نواة</p>
                {communityPool && (
                  <p className="text-sm text-emerald-600" aria-label={`Community: ${communityPool}`}>
                    {loading ? (
                      <span className="inline-flex items-center gap-1">
                        <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24" aria-hidden="true">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Loading...
                      </span>
                    ) : (
                      communityPool
                    )}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-4" role="group" aria-label="User information and menu">
            <div className="hidden md:block text-right" role="group" aria-label="User greeting">
              <p className="text-sm font-medium text-gray-900">Welcome back</p>
              <p className="text-sm text-gray-600" aria-label={`Logged in as: ${userName || 'User'}`}>
                {loading ? (
                  <span className="inline-flex items-center gap-1">
                    <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24" aria-hidden="true">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Loading...
                  </span>
                ) : (
                  userName || 'User'
                )}
              </p>
            </div>

            {/* User Menu */}
            <div className="relative" ref={menuRef}>
              <button
                ref={buttonRef}
                onClick={toggleMenu}
                className="flex items-center space-x-2 bg-emerald-50 hover:bg-emerald-100 rounded-xl px-3 py-2 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
                aria-haspopup="menu"
                aria-expanded={showMenu}
                aria-label="User menu"
                id="user-menu-button"
              >
                <User className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                <span className="hidden md:inline text-emerald-700 font-medium">Menu</span>
                <svg 
                  className={`h-4 w-4 text-emerald-600 transition-transform ${showMenu ? 'rotate-180' : ''}`}
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {showMenu && (
                <div 
                  className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-soft border border-gray-100 py-2 z-50"
                  role="menu"
                  aria-labelledby="user-menu-button"
                  aria-orientation="vertical"
                >
                  <button
                    onClick={() => {
                      router.push('/profile/edit');
                      setShowMenu(false);
                    }}
                    onKeyDown={(e) => handleMenuItemKeyDown(e, () => {
                      router.push('/profile/edit');
                      setShowMenu(false);
                    })}
                    className="w-full text-left px-4 py-2 text-gray-700 hover:bg-gray-50 focus:bg-gray-50 focus:outline-none flex items-center space-x-2"
                    role="menuitem"
                    tabIndex={0}
                  >
                    <Settings className="h-4 w-4" aria-hidden="true" />
                    <span>Edit Profile</span>
                  </button>
                  <button
                    onClick={() => {
                      router.push('/matches/history');
                      setShowMenu(false);
                    }}
                    onKeyDown={(e) => handleMenuItemKeyDown(e, () => {
                      router.push('/matches/history');
                      setShowMenu(false);
                    })}
                    className="w-full text-left px-4 py-2 text-gray-700 hover:bg-gray-50 focus:bg-gray-50 focus:outline-none flex items-center space-x-2"
                    role="menuitem"
                    tabIndex={0}
                  >
                    <User className="h-4 w-4" aria-hidden="true" />
                    <span>Match History</span>
                  </button>
                  <hr className="my-2" role="separator" />
                  <button
                    onClick={handleLogout}
                    onKeyDown={(e) => handleMenuItemKeyDown(e, handleLogout)}
                    className="w-full text-left px-4 py-2 text-red-600 hover:bg-red-50 focus:bg-red-50 focus:outline-none flex items-center space-x-2"
                    role="menuitem"
                    tabIndex={0}
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      
      {/* Screen reader announcements */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {loading && 'Loading user information'}
        {showMenu && 'User menu opened. Use arrow keys to navigate, escape to close.'}
      </div>
    </header>
  );
}
