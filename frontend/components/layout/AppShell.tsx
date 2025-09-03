'use client';

import React from 'react';
import { Header } from '@/components/Header';
import { Footer } from '@/components/layout/Footer';
import { IslamicBackground } from '@/components/ui/IslamicPatterns';

interface AppShellProps {
  children: React.ReactNode;
  showHeader?: boolean;
  showFooter?: boolean;
  variant?: 'default' | 'centered' | 'wide';
  className?: string;
}

export function AppShell({ 
  children, 
  showHeader = true, 
  showFooter = true, 
  variant = 'default',
  className = ''
}: AppShellProps) {
  const getContainerClasses = () => {
    const base = 'min-h-screen flex flex-col';
    
    switch (variant) {
      case 'centered':
        return `${base} items-center justify-center py-8`;
      case 'wide':
        return base;
      default:
        return base;
    }
  };

  const getMainClasses = () => {
    const base = 'flex-1';
    
    switch (variant) {
      case 'centered':
        return `${base} w-full max-w-2xl px-4`;
      case 'wide':
        return `${base} container mx-auto px-4 py-8`;
      default:
        return `${base} container mx-auto px-4 py-8`;
    }
  };

  return (
    <IslamicBackground pattern="arabesque" className="min-h-screen">
      <div className={`bg-gradient-to-br from-emerald-50 via-white to-sage-50 ${getContainerClasses()} ${className}`}>
        {showHeader && <Header />}
        
        <main className={getMainClasses()}>
          {children}
        </main>
        
        {showFooter && <Footer />}
      </div>
    </IslamicBackground>
  );
}