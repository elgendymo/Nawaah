'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface PatternProps {
  className?: string;
  opacity?: number;
  color?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

// Eight-pointed star pattern (Khatam)
export const StarPattern: React.FC<PatternProps> = ({ 
  className, 
  opacity = 0.1, 
  color = '#10b981',
  size = 'md' 
}) => {
  const sizes = {
    sm: 50,
    md: 100,
    lg: 150,
    xl: 200,
  };

  const patternSize = sizes[size];

  return (
    <div className={cn('absolute inset-0 pointer-events-none', className)}>
      <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="star-pattern" x="0" y="0" width={patternSize} height={patternSize} patternUnits="userSpaceOnUse">
            <g transform={`translate(${patternSize/2},${patternSize/2})`}>
              <polygon 
                points="0,-35 10,-10 35,0 10,10 0,35 -10,10 -35,0 -10,-10" 
                fill={color} 
                opacity={opacity} 
              />
              <polygon 
                points="0,-35 10,-10 35,0 10,10 0,35 -10,10 -35,0 -10,-10" 
                fill="none" 
                stroke={color} 
                strokeWidth="0.5" 
                opacity={opacity * 0.5}
                transform="rotate(45)" 
              />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#star-pattern)" />
      </svg>
    </div>
  );
};

// Arabesque pattern
export const ArabesquePattern: React.FC<PatternProps> = ({ 
  className, 
  opacity = 0.1, 
  color = '#10b981',
  size = 'md' 
}) => {
  const sizes = {
    sm: 30,
    md: 50,
    lg: 70,
    xl: 100,
  };

  const patternSize = sizes[size];

  return (
    <div className={cn('absolute inset-0 pointer-events-none', className)}>
      <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="arabesque-pattern" x="0" y="0" width={patternSize} height={patternSize} patternUnits="userSpaceOnUse">
            <circle cx={patternSize/2} cy={patternSize/2} r={patternSize*0.4} fill="none" stroke={color} strokeWidth="0.5" opacity={opacity}/>
            <circle cx="0" cy="0" r={patternSize*0.4} fill="none" stroke={color} strokeWidth="0.5" opacity={opacity}/>
            <circle cx={patternSize} cy="0" r={patternSize*0.4} fill="none" stroke={color} strokeWidth="0.5" opacity={opacity}/>
            <circle cx="0" cy={patternSize} r={patternSize*0.4} fill="none" stroke={color} strokeWidth="0.5" opacity={opacity}/>
            <circle cx={patternSize} cy={patternSize} r={patternSize*0.4} fill="none" stroke={color} strokeWidth="0.5" opacity={opacity}/>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#arabesque-pattern)" />
      </svg>
    </div>
  );
};

// Hexagonal pattern (common in Islamic tiles)
export const HexagonPattern: React.FC<PatternProps> = ({ 
  className, 
  opacity = 0.1, 
  color = '#10b981',
  size = 'md' 
}) => {
  const sizes = {
    sm: 40,
    md: 60,
    lg: 80,
    xl: 100,
  };

  const patternSize = sizes[size];
  const height = patternSize * 0.866; // Height of equilateral triangle

  return (
    <div className={cn('absolute inset-0 pointer-events-none', className)}>
      <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="hexagon-pattern" x="0" y="0" width={patternSize * 1.5} height={height * 2} patternUnits="userSpaceOnUse">
            <polygon 
              points={`${patternSize/2},0 ${patternSize},${height/2} ${patternSize},${height*1.5} ${patternSize/2},${height*2} 0,${height*1.5} 0,${height/2}`}
              fill="none" 
              stroke={color} 
              strokeWidth="0.5" 
              opacity={opacity}
            />
            <polygon 
              points={`${patternSize*1.5},${height/2} ${patternSize*2},${height} ${patternSize*2},${height*2} ${patternSize*1.5},${height*2.5} ${patternSize},${height*2} ${patternSize},${height}`}
              fill="none" 
              stroke={color} 
              strokeWidth="0.5" 
              opacity={opacity}
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#hexagon-pattern)" />
      </svg>
    </div>
  );
};

// Geometric mosaic pattern
export const MosaicPattern: React.FC<PatternProps> = ({ 
  className, 
  opacity = 0.1, 
  color = '#10b981',
  size = 'md' 
}) => {
  const sizes = {
    sm: 30,
    md: 50,
    lg: 70,
    xl: 100,
  };

  const patternSize = sizes[size];

  return (
    <div className={cn('absolute inset-0 pointer-events-none', className)}>
      <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="mosaic-pattern" x="0" y="0" width={patternSize} height={patternSize} patternUnits="userSpaceOnUse">
            <rect x="0" y="0" width={patternSize/2} height={patternSize/2} fill={color} opacity={opacity * 0.3}/>
            <rect x={patternSize/2} y={patternSize/2} width={patternSize/2} height={patternSize/2} fill={color} opacity={opacity * 0.3}/>
            <circle cx={patternSize/2} cy={patternSize/2} r={patternSize/4} fill="none" stroke={color} strokeWidth="0.5" opacity={opacity}/>
            <path d={`M 0 0 L ${patternSize} ${patternSize} M ${patternSize} 0 L 0 ${patternSize}`} stroke={color} strokeWidth="0.5" opacity={opacity * 0.5}/>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#mosaic-pattern)" />
      </svg>
    </div>
  );
};

// Calligraphy-inspired wave pattern
export const CalligraphyPattern: React.FC<PatternProps> = ({ 
  className, 
  opacity = 0.1, 
  color = '#10b981',
  size = 'md' 
}) => {
  const sizes = {
    sm: 60,
    md: 100,
    lg: 140,
    xl: 180,
  };

  const patternSize = sizes[size];

  return (
    <div className={cn('absolute inset-0 pointer-events-none', className)}>
      <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="calligraphy-pattern" x="0" y="0" width={patternSize} height={patternSize/2} patternUnits="userSpaceOnUse">
            <path 
              d={`M 0 ${patternSize/4} Q ${patternSize/4} 0 ${patternSize/2} ${patternSize/4} T ${patternSize} ${patternSize/4}`}
              fill="none" 
              stroke={color} 
              strokeWidth="2" 
              opacity={opacity}
            />
            <path 
              d={`M 0 ${patternSize/4} Q ${patternSize/4} ${patternSize/2} ${patternSize/2} ${patternSize/4} T ${patternSize} ${patternSize/4}`}
              fill="none" 
              stroke={color} 
              strokeWidth="1" 
              opacity={opacity * 0.5}
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#calligraphy-pattern)" />
      </svg>
    </div>
  );
};

// Main pattern background component
interface IslamicBackgroundProps {
  pattern?: 'star' | 'arabesque' | 'hexagon' | 'mosaic' | 'calligraphy';
  children?: React.ReactNode;
  className?: string;
  opacity?: number;
  color?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  gradient?: boolean;
}

export const IslamicBackground: React.FC<IslamicBackgroundProps> = ({
  pattern = 'star',
  children,
  className,
  opacity = 0.1,
  color = '#10b981',
  size = 'md',
  gradient = true,
}) => {
  const patterns = {
    star: StarPattern,
    arabesque: ArabesquePattern,
    hexagon: HexagonPattern,
    mosaic: MosaicPattern,
    calligraphy: CalligraphyPattern,
  };

  const PatternComponent = patterns[pattern];

  return (
    <div className={cn('relative overflow-hidden', className)}>
      {/* Gradient background */}
      {gradient && (
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-50 via-white to-gold-50/30" />
      )}
      
      {/* Pattern overlay */}
      <PatternComponent opacity={opacity} color={color} size={size} />
      
      {/* Content */}
      <div className="relative z-10">
        {children}
      </div>
    </div>
  );
};

// Animated pattern component
export const AnimatedPattern: React.FC<{
  pattern?: 'star' | 'arabesque' | 'hexagon';
  className?: string;
}> = ({ pattern = 'star', className }) => {
  return (
    <div className={cn('relative overflow-hidden', className)}>
      <div className="absolute inset-0 animate-slow-spin">
        <IslamicBackground pattern={pattern} gradient={false} opacity={0.05} size="lg" />
      </div>
      <div className="absolute inset-0 animate-reverse-spin">
        <IslamicBackground pattern={pattern} gradient={false} opacity={0.03} size="xl" />
      </div>
    </div>
  );
};