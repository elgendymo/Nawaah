'use client';

import React, { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface IslamicCardProps {
  children: ReactNode;
  className?: string;
  variant?: 'default' | 'elevated' | 'bordered' | 'gradient';
  pattern?: 'none' | 'subtle' | 'arabesque' | 'geometric';
  hoverable?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
  style?: React.CSSProperties;
  draggable?: boolean;
  onDragStart?: () => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: () => void;
}

export const IslamicCard = React.forwardRef<HTMLDivElement, IslamicCardProps>(
  ({ 
    children, 
    className, 
    variant = 'default',
    pattern = 'subtle',
    hoverable = false,
    onClick,
    ariaLabel,
    style,
    draggable,
    onDragStart,
    onDragOver,
    onDrop,
  }, ref) => {
    const baseStyles = 'relative overflow-hidden rounded-2xl transition-all duration-300';
    
    const variants = {
      default: 'bg-white shadow-soft border border-emerald-100/50',
      elevated: 'bg-white shadow-lg hover:shadow-xl',
      bordered: 'bg-white/95 backdrop-blur-sm border-2 border-emerald-200',
      gradient: 'bg-gradient-to-br from-white via-emerald-50/30 to-white shadow-md',
    };

    const patterns = {
      none: '',
      subtle: 'before:absolute before:inset-0 before:bg-islamic-pattern before:opacity-30 before:pointer-events-none',
      arabesque: 'before:absolute before:inset-0 before:bg-arabesque-pattern before:opacity-20 before:pointer-events-none',
      geometric: 'after:absolute after:top-0 after:right-0 after:w-32 after:h-32 after:bg-geometric-pattern after:opacity-10 after:pointer-events-none',
    };

    const hoverStyles = hoverable 
      ? 'hover:scale-[1.02] hover:shadow-glow cursor-pointer active:scale-[0.98]' 
      : '';

    return (
      <div
        ref={ref}
        className={cn(
          baseStyles,
          variants[variant],
          patterns[pattern],
          hoverStyles,
          'p-6',
          className
        )}
        style={style}
        draggable={draggable}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        aria-label={ariaLabel}
        onKeyDown={(e) => {
          if (onClick && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onClick();
          }
        }}
      >
        <div className="relative z-10">
          {children}
        </div>
      </div>
    );
  }
);

IslamicCard.displayName = 'IslamicCard';

// Specialized card components
export const QuoteCard: React.FC<{
  arabic: string;
  english: string;
  source: string;
  className?: string;
}> = ({ arabic, english, source, className }) => (
  <IslamicCard variant="gradient" pattern="arabesque" className={cn('text-center', className)}>
    <div className="space-y-4">
      <p className="text-2xl font-arabic text-emerald-800 leading-relaxed" dir="rtl">
        {arabic}
      </p>
      <div className="w-16 h-px bg-gradient-to-r from-transparent via-emerald-300 to-transparent mx-auto" />
      <p className="text-gray-700 italic">"{english}"</p>
      <p className="text-sm text-emerald-600 font-medium">{source}</p>
    </div>
  </IslamicCard>
);

export const StatCard: React.FC<{
  icon: ReactNode;
  value: string | number;
  label: string;
  trend?: 'up' | 'down' | 'neutral';
  className?: string;
}> = ({ icon, value, label, trend, className }) => (
  <IslamicCard variant="elevated" pattern="geometric" hoverable className={className}>
    <div className="flex items-start justify-between">
      <div className="space-y-3">
        <div className="bg-emerald-100 p-3 rounded-xl w-fit">
          {icon}
        </div>
        <div>
          <div className="flex items-baseline gap-2">
            <h3 className="text-3xl font-bold text-gray-900">{value}</h3>
            {trend && (
              <span className={cn(
                'text-sm font-medium',
                trend === 'up' ? 'text-emerald-600' : 
                trend === 'down' ? 'text-red-600' : 
                'text-gray-500'
              )}>
                {trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→'}
              </span>
            )}
          </div>
          <p className="text-gray-600 text-sm mt-1">{label}</p>
        </div>
      </div>
    </div>
  </IslamicCard>
);

export const ProfileCard: React.FC<{
  name: string;
  age: number;
  location: string;
  bio?: string;
  matchPercentage?: number;
  isBlurred?: boolean;
  onAction?: (action: 'view' | 'interest' | 'pass') => void;
  className?: string;
}> = ({ name, age, location, bio, matchPercentage, isBlurred = true, onAction, className }) => (
  <IslamicCard variant="bordered" pattern="subtle" className={className}>
    <div className="space-y-4">
      {/* Profile header with modesty blur */}
      <div className={cn(
        'relative rounded-xl overflow-hidden h-48 bg-gradient-to-br from-emerald-100 to-emerald-50',
        isBlurred && 'filter blur-md'
      )}>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-6xl font-bold text-emerald-600/30">
            {name.charAt(0)}
          </div>
        </div>
        {matchPercentage && (
          <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-sm px-3 py-1 rounded-full">
            <span className="text-emerald-600 font-semibold">{matchPercentage}% Match</span>
          </div>
        )}
      </div>

      {/* Profile info */}
      <div className="space-y-2">
        <h3 className="text-xl font-semibold text-gray-900">{name}, {age}</h3>
        <p className="text-gray-600 flex items-center gap-1">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          {location}
        </p>
        {bio && (
          <p className="text-gray-700 text-sm line-clamp-2 mt-3">{bio}</p>
        )}
      </div>

      {/* Action buttons */}
      {onAction && (
        <div className="flex gap-3 pt-2">
          <button
            onClick={() => onAction('pass')}
            className="flex-1 py-2 px-4 rounded-xl border border-gray-300 hover:bg-gray-50 transition-colors"
            aria-label="Pass on this profile"
          >
            Pass
          </button>
          <button
            onClick={() => onAction('view')}
            className="flex-1 py-2 px-4 rounded-xl bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors"
            aria-label="View full profile"
          >
            View
          </button>
          <button
            onClick={() => onAction('interest')}
            className="flex-1 py-2 px-4 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
            aria-label="Show interest"
          >
            Interest
          </button>
        </div>
      )}
    </div>
  </IslamicCard>
);