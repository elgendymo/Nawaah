'use client';

import { LogOut, User, Settings } from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { apiFetchClient } from '@/lib/net/apiFetch.client';

export function DashboardHeader() {
  const [communityPool, setCommunityPool] = useState('');
  const [userName, setUserName] = useState('');
  const [showMenu, setShowMenu] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const loadUserData = async () => {
      try {
        // Add delay to prevent concurrent requests with dashboard
        await new Promise(resolve => setTimeout(resolve, 200));

        const [poolResponse, profileResponse] = await Promise.allSettled([
          apiFetchClient('/api/community/my-pool'),
          apiFetchClient('/api/profile/status')
        ]);

        if (poolResponse.status === 'fulfilled' && poolResponse.value.ok) {
          const poolData = await poolResponse.value.json();
          setCommunityPool(poolData.name);
        } else {
          // User-friendly fallback when community data is unavailable
          setCommunityPool('Loading...');
        }

        // Note: /api/profile/status doesn't return name data, so we don't try to extract it
      } catch (err) {
        // Set user-friendly fallback values
        setCommunityPool('Unavailable');
        setUserName('User');
      }
    };

    // Only load if we have authentication
    const checkAuthAndLoad = async () => {
      try {
        const response = await apiFetchClient('/api/me');
        if (response.ok) {
          const userData = await response.json();
          // Use data from /api/me if available
          if (userData.name) {
            setUserName(userData.name);
          }
          if (userData.community) {
            setCommunityPool(userData.community);
          }
          // Still try to load additional data if needed
          await loadUserData();
        }
      } catch (error) {
        // Set user-friendly fallback values on auth error
        setCommunityPool('Unavailable');
        setUserName('User');
      }
    };
    
    checkAuthAndLoad();
  }, []); // Empty dependency array to prevent re-renders

  const handleLogout = () => {
    // Clear auth token and redirect to login
    document.cookie = 'auth_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    router.push('/login');
  };

  return (
    <header className="bg-white/80 backdrop-blur-sm border-b border-emerald-100 sticky top-0 z-50">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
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
                <h1 className="text-xl font-bold text-gradient">Nawaah</h1>
                <p className="text-sm text-emerald-600 font-arabic">نواة</p>
                {communityPool && (
                  <p className="text-sm text-emerald-600">{communityPool}</p>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <div className="hidden md:block text-right">
              <p className="text-sm font-medium text-gray-900">Welcome back</p>
              <p className="text-sm text-gray-600">{userName}</p>
            </div>

            {/* User Menu */}
            <div className="relative">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="flex items-center space-x-2 bg-emerald-50 hover:bg-emerald-100 rounded-xl px-3 py-2 transition-colors"
              >
                <User className="h-5 w-5 text-emerald-600" />
                <span className="hidden md:inline text-emerald-700 font-medium">Menu</span>
              </button>

              {showMenu && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-soft border border-gray-100 py-2 z-50">
                  <button
                    onClick={() => {
                      router.push('/profile/edit');
                      setShowMenu(false);
                    }}
                    className="w-full text-left px-4 py-2 text-gray-700 hover:bg-gray-50 flex items-center space-x-2"
                  >
                    <Settings className="h-4 w-4" />
                    <span>Edit Profile</span>
                  </button>
                  <button
                    onClick={() => {
                      router.push('/matches/history');
                      setShowMenu(false);
                    }}
                    className="w-full text-left px-4 py-2 text-gray-700 hover:bg-gray-50 flex items-center space-x-2"
                  >
                    <User className="h-4 w-4" />
                    <span>Match History</span>
                  </button>
                  <hr className="my-2" />
                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-4 py-2 text-red-600 hover:bg-red-50 flex items-center space-x-2"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
