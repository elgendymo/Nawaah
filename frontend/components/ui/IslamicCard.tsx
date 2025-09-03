// Minimal Islamic Card Component - matches original design aesthetic

import React, { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface IslamicCardProps {
  children: ReactNode;
  className?: string;
  variant?: 'default' | 'elevated' | 'bordered';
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
    hoverable = false,
    onClick,
    ariaLabel,
    style,
    draggable,
    onDragStart,
    onDragOver,
    onDrop,
  }, ref) => {
    // Use the original clean card styling
    const baseStyles = 'card'; // This uses the original .card class from globals.css
    
    const variants = {
      default: '',
      elevated: 'shadow-glow',
      bordered: 'border-2 border-emerald-200',
    };

    const hoverStyles = hoverable 
      ? 'hover:shadow-glow cursor-pointer transition-all duration-200' 
      : '';

    return (
      <div
        ref={ref}
        className={cn(
          baseStyles,
          variants[variant],
          hoverStyles,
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
        {children}
      </div>
    );
  }
);

IslamicCard.displayName = 'IslamicCard';

// Simple StatCard for dashboard stats (matches original design)
interface StatCardProps {
  icon: ReactNode;
  value: string | number;
  label: string;
  trend?: 'up' | 'down' | 'neutral';
}

export const StatCard = ({ icon, value, label, trend = 'neutral' }: StatCardProps) => {
  const trendColors = {
    up: 'text-emerald-600',
    down: 'text-red-600',
    neutral: 'text-gray-600'
  };

  return (
    <div className="card text-center">
      <div className="bg-emerald-100 p-3 rounded-full w-12 h-12 mx-auto mb-3 flex items-center justify-center">
        {icon}
      </div>
      <h3 className="text-2xl font-bold text-gray-900">{value}</h3>
      <p className={cn("text-sm", trendColors[trend])}>{label}</p>
    </div>
  );
};

// Simple ProfileCard for user profiles (matches original design)
interface ProfileCardProps {
  name: string;
  age?: number;
  location?: string;
  children?: ReactNode;
  className?: string;
}

export const ProfileCard = ({ name, age, location, children, className }: ProfileCardProps) => {
  return (
    <div className={cn("card", className)}>
      <div className="text-center mb-4">
        <div className="bg-emerald-100 p-3 rounded-full w-16 h-16 mx-auto mb-3 flex items-center justify-center">
          <span className="text-emerald-600 font-bold text-xl">
            {name.charAt(0).toUpperCase()}
          </span>
        </div>
        <h3 className="text-xl font-semibold text-gray-900">{name}</h3>
        {age && location && (
          <p className="text-gray-600">{age} years • {location}</p>
        )}
      </div>
      {children}
    </div>
  );
};