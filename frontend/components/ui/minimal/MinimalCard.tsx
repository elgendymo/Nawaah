'use client';

import React, { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface MinimalCardProps {
  children: ReactNode;
  className?: string;
  hoverable?: boolean;
  onClick?: () => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  testId?: string;
}

/**
 * MinimalCard - A clean, minimal card component
 * Uses the standard .card class from globals.css
 * Maintains the original aesthetic from Aug 28, 2025
 */
export const MinimalCard = React.forwardRef<HTMLDivElement, MinimalCardProps>(
  ({ 
    children, 
    className, 
    hoverable = false,
    onClick,
    draggable,
    onDragStart,
    onDragOver,
    onDrop,
    testId,
  }, ref) => {
    const hoverStyles = hoverable 
      ? 'hover:shadow-glow transition-all duration-200 cursor-pointer' 
      : '';

    return (
      <div
        ref={ref}
        className={cn('card', hoverStyles, className)}
        onClick={onClick}
        draggable={draggable}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDrop={onDrop}
        data-testid={testId}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={(e) => {
          if (onClick && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onClick();
          }
        }}
      >
        {children}
      </div>
    );
  }
);

MinimalCard.displayName = 'MinimalCard';

interface StatCardProps {
  icon: ReactNode;
  value: string | number;
  label: string;
  className?: string;
}

/**
 * StatCard - A minimal statistics card
 * Displays an icon, value, and label in a clean format
 */
export const StatCard: React.FC<StatCardProps> = ({ 
  icon, 
  value, 
  label,
  className 
}) => {
  return (
    <MinimalCard className={cn('text-center', className)}>
      <div className="bg-emerald-100 p-3 rounded-full w-12 h-12 mx-auto mb-3 flex items-center justify-center">
        {icon}
      </div>
      <h3 className="text-2xl font-bold text-gray-900">{value}</h3>
      <p className="text-sm text-gray-600">{label}</p>
    </MinimalCard>
  );
};

interface ProfileCardProps {
  name: string;
  initials?: string;
  age?: number;
  location?: string;
  children?: ReactNode;
  className?: string;
}

/**
 * ProfileCard - A minimal profile card
 * Displays user profile information with avatar
 */
export const ProfileCard: React.FC<ProfileCardProps> = ({ 
  name, 
  initials,
  age, 
  location, 
  children,
  className 
}) => {
  const displayInitials = initials || name.split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <MinimalCard className={cn('text-center', className)}>
      <div className="bg-emerald-100 w-16 h-16 rounded-full mx-auto mb-3 flex items-center justify-center">
        <span className="text-2xl font-bold text-emerald-600">
          {displayInitials}
        </span>
      </div>
      <h3 className="text-xl font-semibold text-gray-900 mb-1">{name}</h3>
      {(age || location) && (
        <p className="text-gray-600 mb-4">
          {age && `${age} years`}
          {age && location && ' • '}
          {location}
        </p>
      )}
      {children}
    </MinimalCard>
  );
};