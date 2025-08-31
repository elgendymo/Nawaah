'use client';

import React, { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface IslamicButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  isLoading?: boolean;
  loadingText?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
  pattern?: boolean;
}

export const IslamicButton = React.forwardRef<HTMLButtonElement, IslamicButtonProps>(
  ({
    children,
    className,
    variant = 'primary',
    size = 'md',
    isLoading = false,
    loadingText = 'Loading...',
    leftIcon,
    rightIcon,
    fullWidth = false,
    pattern = false,
    disabled,
    ...props
  }, ref) => {
    const baseStyles = `
      relative inline-flex items-center justify-center font-medium
      transition-all duration-300 ease-in-out
      focus:outline-none focus:ring-2 focus:ring-offset-2
      disabled:opacity-50 disabled:cursor-not-allowed
      overflow-hidden group
    `;

    const variants = {
      primary: `
        bg-gradient-to-r from-emerald-600 to-emerald-700 text-white
        hover:from-emerald-700 hover:to-emerald-800
        focus:ring-emerald-500 shadow-lg hover:shadow-xl
        active:scale-[0.98]
      `,
      secondary: `
        bg-gradient-to-r from-gold-500 to-gold-600 text-white
        hover:from-gold-600 hover:to-gold-700
        focus:ring-gold-500 shadow-md hover:shadow-lg
      `,
      outline: `
        bg-transparent border-2 border-emerald-600 text-emerald-600
        hover:bg-emerald-50 hover:border-emerald-700
        focus:ring-emerald-500
      `,
      ghost: `
        bg-transparent text-gray-700
        hover:bg-gray-100 hover:text-gray-900
        focus:ring-gray-500
      `,
      danger: `
        bg-gradient-to-r from-red-500 to-red-600 text-white
        hover:from-red-600 hover:to-red-700
        focus:ring-red-500 shadow-md hover:shadow-lg
      `,
      success: `
        bg-gradient-to-r from-emerald-500 to-teal-600 text-white
        hover:from-emerald-600 hover:to-teal-700
        focus:ring-emerald-500 shadow-md hover:shadow-lg
      `,
    };

    const sizes = {
      sm: 'px-3 py-1.5 text-sm rounded-lg',
      md: 'px-5 py-2.5 text-base rounded-xl',
      lg: 'px-7 py-3 text-lg rounded-xl',
      xl: 'px-9 py-4 text-xl rounded-2xl',
    };

    const widthStyles = fullWidth ? 'w-full' : '';

    return (
      <button
        ref={ref}
        className={cn(
          baseStyles,
          variants[variant],
          sizes[size],
          widthStyles,
          className
        )}
        disabled={disabled || isLoading}
        {...props}
      >
        {/* Background pattern overlay */}
        {pattern && (
          <div className="absolute inset-0 opacity-10 bg-islamic-pattern pointer-events-none" />
        )}

        {/* Hover effect overlay */}
        <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-10 transition-opacity pointer-events-none" />

        {/* Button content */}
        <span className="relative flex items-center gap-2">
          {isLoading ? (
            <>
              <LoadingSpinner size={size} />
              <span>{loadingText}</span>
            </>
          ) : (
            <>
              {leftIcon && <span className="flex-shrink-0">{leftIcon}</span>}
              <span>{children}</span>
              {rightIcon && <span className="flex-shrink-0">{rightIcon}</span>}
            </>
          )}
        </span>

        {/* Ripple effect on click */}
        <span className="absolute inset-0 pointer-events-none">
          <span className="animate-ripple absolute inset-0 rounded-full bg-white/30" />
        </span>
      </button>
    );
  }
);

IslamicButton.displayName = 'IslamicButton';

// Loading spinner component
const LoadingSpinner: React.FC<{ size: 'sm' | 'md' | 'lg' | 'xl' }> = ({ size }) => {
  const sizeClasses = {
    sm: 'w-3 h-3',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
    xl: 'w-6 h-6',
  };

  return (
    <svg
      className={cn('animate-spin', sizeClasses[size])}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
};

// Specialized button components
export const PrayerButton: React.FC<{
  prayerName: string;
  time: string;
  isPassed?: boolean;
  isNext?: boolean;
  onClick?: () => void;
}> = ({ prayerName, time, isPassed = false, isNext = false, onClick }) => (
  <IslamicButton
    variant={isNext ? 'primary' : isPassed ? 'ghost' : 'outline'}
    size="md"
    onClick={onClick}
    className={cn(
      'relative',
      isNext && 'animate-pulse-soft'
    )}
    leftIcon={
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
              d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    }
  >
    <span className="flex flex-col items-start">
      <span className="font-semibold">{prayerName}</span>
      <span className="text-xs opacity-75">{time}</span>
    </span>
  </IslamicButton>
);

export const ActionButton: React.FC<{
  action: 'like' | 'pass' | 'message' | 'view';
  onClick?: () => void;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
}> = ({ action, onClick, disabled, size = 'md' }) => {
  const icons = {
    like: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
              d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
      </svg>
    ),
    pass: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
      </svg>
    ),
    message: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
              d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
      </svg>
    ),
    view: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
              d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
      </svg>
    ),
  };

  const variants = {
    like: 'success',
    pass: 'danger',
    message: 'secondary',
    view: 'primary',
  } as const;

  return (
    <IslamicButton
      variant={variants[action]}
      size={size}
      onClick={onClick}
      disabled={disabled}
      leftIcon={icons[action]}
      className="min-w-[100px]"
    >
      {action.charAt(0).toUpperCase() + action.slice(1)}
    </IslamicButton>
  );
};