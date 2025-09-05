'use client';

import { LucideIcon } from 'lucide-react';
import { memo, useCallback, useState, useRef, useEffect } from 'react';

interface EmptyStateAction {
  label: string;
  onClick: () => void | Promise<void>;
  disabled?: boolean;
  loadingText?: string;
  variant?: 'primary' | 'secondary';
}

interface EmptyStateProps {
  /** Main heading text for the empty state */
  title: string;
  /** Descriptive text explaining the empty state */
  description: string;
  /** Lucide icon to display */
  icon: LucideIcon;
  /** Optional action button configuration */
  action?: EmptyStateAction;
  /** Additional CSS classes */
  className?: string;
  /** Variant for different styling contexts */
  variant?: 'default' | 'compact' | 'centered';
  /** Unique identifier for accessibility */
  id?: string;
}

/**
 * Empty state component for displaying when no content is available
 * Provides accessible, user-friendly messaging with optional call-to-action
 */
export const EmptyState = memo(function EmptyState({ 
  title, 
  description, 
  icon: Icon, 
  action, 
  className = '',
  variant = 'default',
  id
}: EmptyStateProps) {
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  
  // Generate unique IDs for accessibility
  const componentId = id || `empty-state-${Math.random().toString(36).substr(2, 9)}`;
  const titleId = `${componentId}-title`;
  const descriptionId = `${componentId}-description`;
  const errorId = `${componentId}-error`;

  /**
   * Sanitizes text content to prevent XSS attacks
   * Removes potentially dangerous HTML and scripts
   */
  const sanitizeText = useCallback((text: string): string => {
    // Remove HTML tags and decode entities safely
    return text.replace(/<[^>]*>/g, '').trim();
  }, []);

  /**
   * Handles action button click with proper loading states and error handling
   * Supports both sync and async operations with AbortController
   */
  const handleActionClick = useCallback(async () => {
    if (!action || isActionLoading || action.disabled) return;

    // Create AbortController for this action
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsActionLoading(true);
    setActionError(null);

    try {
      const result = action.onClick();
      
      // Handle both sync and async actions
      if (result instanceof Promise) {
        await result;
      }
      
      if (controller.signal.aborted) return;
      
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      
      const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
      setActionError(errorMessage);
      
      // Focus button for accessibility after error
      setTimeout(() => {
        if (!controller.signal.aborted) {
          buttonRef.current?.focus();
        }
      }, 100);
    } finally {
      if (!controller.signal.aborted) {
        setIsActionLoading(false);
      }
    }
  }, [action, isActionLoading]);

  /**
   * Keyboard event handler for enhanced accessibility
   */
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && actionError) {
      setActionError(null);
      buttonRef.current?.focus();
    }
  }, [actionError]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  // Sanitize props to prevent XSS
  const safeTitle = sanitizeText(title);
  const safeDescription = sanitizeText(description);

  // Determine styling based on variant
  const containerClasses = [
    'text-center',
    variant === 'compact' ? 'py-6' : variant === 'centered' ? 'py-16' : 'py-12',
    className
  ].filter(Boolean).join(' ');

  const iconContainerClasses = [
    'p-4 rounded-full mx-auto mb-6 flex items-center justify-center transition-colors',
    variant === 'compact' ? 'w-16 h-16' : 'w-20 h-20',
    'bg-emerald-50 border border-emerald-100'
  ].join(' ');

  const iconClasses = [
    variant === 'compact' ? 'h-8 w-8' : 'h-10 w-10',
    'text-emerald-500'
  ].join(' ');

  return (
    <div 
      className={containerClasses}
      role="region"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onKeyDown={handleKeyDown}
      id={componentId}
    >
      {/* Icon */}
      <div 
        className={iconContainerClasses}
        role="img"
        aria-label={`${safeTitle} illustration`}
      >
        <Icon className={iconClasses} aria-hidden="true" />
      </div>
      
      {/* Title */}
      <h3 
        id={titleId}
        className={`font-semibold text-gray-900 mb-2 ${
          variant === 'compact' ? 'text-lg' : 'text-xl'
        }`}
        role="heading"
        aria-level={3}
      >
        {safeTitle}
      </h3>
      
      {/* Description */}
      <p 
        id={descriptionId}
        className="text-gray-600 max-w-md mx-auto mb-6 leading-relaxed"
      >
        {safeDescription}
      </p>
      
      {/* Error Message */}
      {actionError && (
        <div 
          id={errorId}
          role="alert"
          aria-live="assertive"
          className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg max-w-md mx-auto"
        >
          <div className="flex items-center space-x-2">
            <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>⚠️ {actionError}</span>
          </div>
        </div>
      )}
      
      {/* Action Button */}
      {action && (
        <button
          ref={buttonRef}
          onClick={handleActionClick}
          disabled={isActionLoading || action.disabled}
          className={`transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 ${
            action.variant === 'secondary' 
              ? 'btn-outline hover:bg-emerald-50' 
              : 'btn-primary shadow-lg hover:shadow-xl'
          }`}
          aria-describedby={actionError ? errorId : descriptionId}
          aria-label={`${action.label}${action.disabled ? ' (disabled)' : ''}`}
        >
          {isActionLoading ? (
            <span className="flex items-center space-x-2">
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span>{action.loadingText || 'Loading...'}</span>
            </span>
          ) : (
            action.label
          )}
        </button>
      )}
      
      {/* Screen reader announcements */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {isActionLoading && `${action?.loadingText || 'Loading'}, please wait`}
        {actionError && `Error occurred: ${actionError}. Press Escape to dismiss.`}
      </div>
    </div>
  );
});

EmptyState.displayName = 'EmptyState';

export default EmptyState;