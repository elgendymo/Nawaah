'use client';

import React, { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface PageContainerProps {
  children: ReactNode;
  className?: string;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '6xl' | 'full';
}

/**
 * PageContainer - Main page wrapper with consistent padding and max-width
 * Maintains the original minimal aesthetic from Aug 28, 2025
 */
export const PageContainer: React.FC<PageContainerProps> = ({ 
  children, 
  className,
  maxWidth = 'xl' 
}) => {
  const maxWidths = {
    sm: 'max-w-sm',
    md: 'max-w-md', 
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '6xl': 'max-w-6xl',
    full: 'max-w-full',
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-sage-50">
      <div className={cn('container mx-auto px-4 py-8', maxWidths[maxWidth], className)}>
        {children}
      </div>
    </div>
  );
};

interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

/**
 * PageHeader - Consistent page header with title, subtitle, and optional actions
 */
export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  icon,
  actions,
  className
}) => {
  return (
    <div className={cn('text-center mb-8', className)}>
      {icon && (
        <div className="bg-emerald-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
          {icon}
        </div>
      )}
      <h1 className="text-3xl font-bold text-gray-900 mb-2">{title}</h1>
      {subtitle && (
        <p className="text-gray-600 mb-4">{subtitle}</p>
      )}
      {actions && (
        <div className="flex justify-center gap-4 mt-4">
          {actions}
        </div>
      )}
    </div>
  );
};

interface GridProps {
  children: ReactNode;
  cols?: 1 | 2 | 3 | 4;
  gap?: 2 | 4 | 6 | 8;
  className?: string;
}

/**
 * Grid - Responsive grid layout component
 */
export const Grid: React.FC<GridProps> = ({ 
  children, 
  cols = 1, 
  gap = 6,
  className 
}) => {
  const gridCols = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 md:grid-cols-2',
    3: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3',
    4: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4',
  };

  const gaps = {
    2: 'gap-2',
    4: 'gap-4',
    6: 'gap-6', 
    8: 'gap-8',
  };

  return (
    <div className={cn('grid', gridCols[cols], gaps[gap], className)}>
      {children}
    </div>
  );
};

interface LoadingStateProps {
  message?: string;
  className?: string;
}

/**
 * LoadingState - Minimal loading component
 */
export const LoadingState: React.FC<LoadingStateProps> = ({ 
  message = 'Loading...',
  className 
}) => {
  return (
    <div className={cn('card text-center py-12', className)}>
      <div className="flex items-center justify-center mb-4">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600" />
      </div>
      <p className="text-gray-600">{message}</p>
    </div>
  );
};

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/**
 * EmptyState - Minimal empty state component
 */
export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon,
  action,
  className
}) => {
  return (
    <div className={cn('card text-center py-12', className)}>
      {icon && (
        <div className="bg-gray-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
          {icon}
        </div>
      )}
      <h3 className="text-xl font-semibold text-gray-900 mb-2">{title}</h3>
      {description && (
        <p className="text-gray-600 mb-6">{description}</p>
      )}
      {action}
    </div>
  );
};

interface ProgressBarProps {
  steps: number;
  currentStep: number;
  className?: string;
}

/**
 * ProgressBar - Minimal step progress indicator
 */
export const ProgressBar: React.FC<ProgressBarProps> = ({
  steps,
  currentStep,
  className
}) => {
  return (
    <div className={cn('flex justify-center mt-8', className)}>
      <div className="flex items-center gap-2">
        {Array.from({ length: steps }, (_, i) => i + 1).map((step, index) => (
          <React.Fragment key={step}>
            <div 
              className={cn(
                'w-3 h-3 rounded-full',
                step <= currentStep ? 'bg-emerald-500' : 'bg-gray-300'
              )}
            />
            {index < steps - 1 && (
              <div 
                className={cn(
                  'w-8 h-1 rounded',
                  step < currentStep ? 'bg-emerald-500' : 'bg-gray-300'
                )}
              />
            )}
          </React.Fragment>
        ))}
        <div className="text-sm text-emerald-600 font-medium ml-2">
          Step {currentStep} of {steps}
        </div>
      </div>
    </div>
  );
};