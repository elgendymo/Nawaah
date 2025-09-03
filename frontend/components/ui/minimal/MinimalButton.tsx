'use client';

import React, { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface MinimalButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  isLoading?: boolean;
  loadingText?: string;
  fullWidth?: boolean;
  children: ReactNode;
}

/**
 * MinimalButton - A clean, minimal button component
 * Uses the standard button classes from globals.css
 * Maintains the original aesthetic from Aug 28, 2025
 */
export const MinimalButton = React.forwardRef<HTMLButtonElement, MinimalButtonProps>(
  ({
    variant = 'primary',
    size = 'md',
    leftIcon,
    rightIcon,
    isLoading = false,
    loadingText = 'Loading...',
    fullWidth = false,
    children,
    className,
    disabled,
    ...props
  }, ref) => {
    
    const baseStyles = 'font-medium transition-all duration-200 inline-flex items-center justify-center gap-2';
    
    const variants = {
      primary: 'btn-primary',
      secondary: 'btn-secondary', 
      outline: 'btn-outline',
      ghost: 'bg-transparent hover:bg-gray-50 text-gray-700',
    };

    const sizes = {
      sm: 'py-2 px-4 text-sm',
      md: 'py-3 px-6',
      lg: 'py-4 px-8 text-lg',
    };

    const widthStyle = fullWidth ? 'w-full' : '';
    
    return (
      <button
        ref={ref}
        className={cn(
          baseStyles,
          variants[variant],
          sizes[size],
          widthStyle,
          disabled || isLoading ? 'opacity-50 cursor-not-allowed' : '',
          className
        )}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <>
            <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
            {loadingText}
          </>
        ) : (
          <>
            {leftIcon}
            {children}
            {rightIcon}
          </>
        )}
      </button>
    );
  }
);

MinimalButton.displayName = 'MinimalButton';

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: ReactNode;
  label: string;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * IconButton - A minimal icon-only button
 * Accessible with aria-label
 */
export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ icon, label, size = 'md', className, ...props }, ref) => {
    const sizes = {
      sm: 'p-2',
      md: 'p-3',
      lg: 'p-4',
    };

    return (
      <button
        ref={ref}
        aria-label={label}
        className={cn(
          'rounded-lg hover:bg-gray-100 transition-colors duration-200',
          sizes[size],
          className
        )}
        {...props}
      >
        {icon}
      </button>
    );
  }
);

IconButton.displayName = 'IconButton';