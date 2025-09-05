'use client';

import { Heart, Users } from 'lucide-react';
import Image from 'next/image';
import { useState, useCallback } from 'react';

interface HeaderProps {
  className?: string;
  variant?: 'default' | 'minimal';
}

/**
 * Header component with branding and key value propositions
 * Provides accessible navigation and responsive design
 */
export function Header({ className = '', variant = 'default' }: HeaderProps) {
  const [imageError, setImageError] = useState(false);

  /**
   * Handles image loading errors with graceful fallback
   */
  const handleImageError = useCallback(() => {
    setImageError(true);
  }, []);

  /**
   * Renders the logo with error handling and accessibility
   */
  const renderLogo = useCallback(() => {
    if (imageError) {
      // Fallback when image fails to load
      return (
        <div 
          className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center"
          role="img"
          aria-label="Nawaah Logo"
        >
          <Heart className="h-5 w-5 text-emerald-600" aria-hidden="true" />
        </div>
      );
    }

    return (
      <Image
        src="/assets/photos/nawaah-logo.png"
        alt="Nawaah - Islamic Marriage Platform Logo"
        width={40}
        height={40}
        className="rounded-xl object-contain"
        quality={100}
        priority
        unoptimized={false}
        onError={handleImageError}
        style={{
          imageRendering: 'crisp-edges',
        }}
        sizes="40px"
      />
    );
  }, [imageError, handleImageError]);

  const containerClasses = `bg-white/80 backdrop-blur-sm border-b border-emerald-100 sticky top-0 z-50 ${className}`;

  return (
    <header 
      className={containerClasses}
      role="banner"
      aria-label="Nawaah site header"
    >
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          {/* Brand Section */}
          <div className="flex items-center space-x-3" role="group" aria-label="Site branding">
            {renderLogo()}
            <div>
              <h1 
                className="text-xl font-bold text-gradient"
                role="heading"
                aria-level={1}
              >
                Nawaah
              </h1>
              <p 
                className="text-sm text-emerald-600 font-arabic" 
                lang="ar"
                aria-label="Nawaah in Arabic: Nawaah"
              >
                نواة
              </p>
            </div>
          </div>

          {/* Value Propositions - Only show in default variant */}
          {variant === 'default' && (
            <div 
              className="hidden md:flex items-center space-x-6 text-sm text-gray-600"
              role="group"
              aria-label="Key features"
            >
              <div 
                className="flex items-center space-x-2"
                role="group"
                aria-label="Halal and Shariah compliant feature"
              >
                <Heart 
                  className="h-4 w-4 text-emerald-500" 
                  aria-hidden="true"
                  role="img"
                />
                <span>Halal & Shariah-Aligned</span>
              </div>
              <div 
                className="flex items-center space-x-2"
                role="group"
                aria-label="Community driven feature"
              >
                <Users 
                  className="h-4 w-4 text-emerald-500" 
                  aria-hidden="true"
                  role="img"
                />
                <span>Community-Driven</span>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* Screen reader announcements */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {imageError && 'Logo image failed to load, showing fallback icon'}
      </div>
    </header>
  );
}
