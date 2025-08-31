'use client';

import React, { useState, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

// Animated Islamic star that rotates
interface AnimatedStarProps {
  size?: number;
  color?: string;
  speed?: 'slow' | 'medium' | 'fast';
  className?: string;
}

export const AnimatedStar: React.FC<AnimatedStarProps> = ({
  size = 60,
  color = '#10b981',
  speed = 'medium',
  className,
}) => {
  const speeds = {
    slow: 'animate-spin-slow',
    medium: 'animate-spin',
    fast: 'animate-spin-fast',
  };

  return (
    <div className={cn('inline-block', speeds[speed], className)}>
      <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <g transform="translate(50,50)">
          <polygon
            points="0,-35 10,-10 35,0 10,10 0,35 -10,10 -35,0 -10,-10"
            fill={color}
            opacity="0.2"
          />
          <polygon
            points="0,-35 10,-10 35,0 10,10 0,35 -10,10 -35,0 -10,-10"
            fill="none"
            stroke={color}
            strokeWidth="2"
            transform="rotate(45)"
          />
        </g>
      </svg>
    </div>
  );
};

// Floating elements with Islamic patterns
interface FloatingElementProps {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  intensity?: 'subtle' | 'moderate' | 'strong';
  className?: string;
}

export const FloatingElement: React.FC<FloatingElementProps> = ({
  children,
  delay = 0,
  duration = 3,
  intensity = 'moderate',
  className,
}) => {
  const intensities = {
    subtle: 'animate-float-subtle',
    moderate: 'animate-float',
    strong: 'animate-float-strong',
  };

  return (
    <div
      className={cn(intensities[intensity], className)}
      style={{
        animationDelay: `${delay}s`,
        animationDuration: `${duration}s`,
      }}
    >
      {children}
    </div>
  );
};

// Ripple effect for buttons and interactions
interface RippleEffectProps {
  children: React.ReactNode;
  color?: string;
  duration?: number;
  className?: string;
  onClick?: () => void;
}

export const RippleEffect: React.FC<RippleEffectProps> = ({
  children,
  color = 'rgba(16, 185, 129, 0.5)',
  duration = 600,
  className,
  onClick,
}) => {
  const [ripples, setRipples] = useState<Array<{
    id: number;
    x: number;
    y: number;
  }>>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  const addRipple = (event: React.MouseEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const newRipple = {
      id: Date.now(),
      x,
      y,
    };

    setRipples(prev => [...prev, newRipple]);

    // Remove ripple after animation
    setTimeout(() => {
      setRipples(prev => prev.filter(ripple => ripple.id !== newRipple.id));
    }, duration);

    if (onClick) onClick();
  };

  const handleKeyPress = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (onClick) onClick();
    }
  };

  return (
    <div
      ref={containerRef}
      className={cn('relative overflow-hidden cursor-pointer', className)}
      onClick={addRipple}
      onKeyDown={handleKeyPress}
      role="button"
      tabIndex={0}
      aria-pressed="false"
    >
      {children}
      {ripples.map(ripple => (
        <span
          key={ripple.id}
          className="absolute pointer-events-none animate-ripple"
          style={{
            left: ripple.x - 50,
            top: ripple.y - 50,
            width: 100,
            height: 100,
            borderRadius: '50%',
            backgroundColor: color,
            animationDuration: `${duration}ms`,
          }}
        />
      ))}
    </div>
  );
};

// Shimmer loading effect
interface ShimmerProps {
  width?: string | number;
  height?: string | number;
  className?: string;
  variant?: 'text' | 'avatar' | 'card' | 'button';
}

export const Shimmer: React.FC<ShimmerProps> = ({
  width = '100%',
  height = '1rem',
  className,
  variant = 'text',
}) => {
  const variants = {
    text: 'rounded',
    avatar: 'rounded-full aspect-square',
    card: 'rounded-xl',
    button: 'rounded-lg',
  };

  return (
    <div
      className={cn(
        'bg-gradient-to-r from-emerald-100 via-emerald-200 to-emerald-100',
        'bg-[length:200%_100%] animate-shimmer',
        variants[variant],
        className
      )}
      style={{ width, height }}
    />
  );
};

// Typewriter effect for Islamic quotes
interface TypewriterProps {
  text: string;
  speed?: number;
  delay?: number;
  className?: string;
  onComplete?: () => void;
}

export const Typewriter: React.FC<TypewriterProps> = ({
  text,
  speed = 100,
  delay = 0,
  className,
  onComplete,
}) => {
  const [displayedText, setDisplayedText] = useState('');
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    if (delay > 0) {
      setTimeout(() => {
        startTyping();
      }, delay);
    } else {
      startTyping();
    }

    function startTyping() {
      let index = 0;
      const timer = setInterval(() => {
        if (index < text.length) {
          setDisplayedText(text.substring(0, index + 1));
          index++;
        } else {
          clearInterval(timer);
          setIsComplete(true);
          if (onComplete) onComplete();
        }
      }, speed);

      return () => clearInterval(timer);
    }
  }, [text, speed, delay, onComplete]);

  return (
    <span className={className}>
      {displayedText}
      {!isComplete && (
        <span className="animate-blink border-r-2 border-emerald-500 ml-1" />
      )}
    </span>
  );
};

// Staggered animation for lists
interface StaggeredAnimationProps {
  children: React.ReactNode[];
  delay?: number;
  animation?: 'fadeIn' | 'slideUp' | 'slideRight' | 'scale';
  className?: string;
}

export const StaggeredAnimation: React.FC<StaggeredAnimationProps> = ({
  children,
  delay = 100,
  animation = 'fadeIn',
  className,
}) => {
  const [visibleItems, setVisibleItems] = useState<boolean[]>(
    new Array(children.length).fill(false)
  );

  useEffect(() => {
    children.forEach((_, index) => {
      setTimeout(() => {
        setVisibleItems(prev => {
          const newState = [...prev];
          newState[index] = true;
          return newState;
        });
      }, index * delay);
    });
  }, [children, delay]);

  const animations = {
    fadeIn: 'opacity-0 animate-fade-in',
    slideUp: 'translate-y-4 opacity-0 animate-slide-up',
    slideRight: '-translate-x-4 opacity-0 animate-slide-right',
    scale: 'scale-0 animate-scale-in',
  };

  return (
    <div className={className}>
      {children.map((child, index) => (
        <div
          key={index}
          className={cn(
            'transition-all duration-500',
            !visibleItems[index] && animations[animation],
            visibleItems[index] && 'opacity-100 translate-x-0 translate-y-0 scale-100'
          )}
        >
          {child}
        </div>
      ))}
    </div>
  );
};

// Parallax scrolling effect
interface ParallaxProps {
  children: React.ReactNode;
  speed?: number;
  className?: string;
}

export const Parallax: React.FC<ParallaxProps> = ({
  children,
  speed = 0.5,
  className,
}) => {
  const [offsetY, setOffsetY] = useState(0);
  const elementRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      if (elementRef.current) {
        const rect = elementRef.current.getBoundingClientRect();
        const isVisible = rect.bottom >= 0 && rect.top <= window.innerHeight;
        
        if (isVisible) {
          setOffsetY(window.pageYOffset * speed);
        }
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [speed]);

  return (
    <div
      ref={elementRef}
      className={cn('will-change-transform', className)}
      style={{
        transform: `translateY(${offsetY}px)`,
      }}
    >
      {children}
    </div>
  );
};

// Intersection observer for animations
interface InViewAnimationProps {
  children: React.ReactNode;
  animation?: 'fadeIn' | 'slideUp' | 'slideLeft' | 'slideRight' | 'scale' | 'rotate';
  threshold?: number;
  delay?: number;
  className?: string;
}

export const InViewAnimation: React.FC<InViewAnimationProps> = ({
  children,
  animation = 'fadeIn',
  threshold = 0.1,
  delay = 0,
  className,
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const elementRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry && entry.isIntersecting) {
          setTimeout(() => {
            setIsVisible(true);
          }, delay);
          observer.unobserve(entry.target);
        }
      },
      { threshold }
    );

    if (elementRef.current) {
      observer.observe(elementRef.current);
    }

    return () => observer.disconnect();
  }, [threshold, delay]);

  const animations = {
    fadeIn: {
      initial: 'opacity-0',
      animate: 'opacity-100',
    },
    slideUp: {
      initial: 'opacity-0 translate-y-8',
      animate: 'opacity-100 translate-y-0',
    },
    slideLeft: {
      initial: 'opacity-0 translate-x-8',
      animate: 'opacity-100 translate-x-0',
    },
    slideRight: {
      initial: 'opacity-0 -translate-x-8',
      animate: 'opacity-100 translate-x-0',
    },
    scale: {
      initial: 'opacity-0 scale-75',
      animate: 'opacity-100 scale-100',
    },
    rotate: {
      initial: 'opacity-0 rotate-12',
      animate: 'opacity-100 rotate-0',
    },
  };

  return (
    <div
      ref={elementRef}
      className={cn(
        'transition-all duration-700 ease-out',
        isVisible ? animations[animation].animate : animations[animation].initial,
        className
      )}
    >
      {children}
    </div>
  );
};

// Breathing animation for emphasis
interface BreathingProps {
  children: React.ReactNode;
  intensity?: 'subtle' | 'moderate' | 'strong';
  duration?: number;
  className?: string;
}

export const Breathing: React.FC<BreathingProps> = ({
  children,
  intensity = 'moderate',
  duration = 3,
  className,
}) => {
  const intensities = {
    subtle: 'animate-pulse',
    moderate: 'animate-breathing',
    strong: 'animate-breathing-strong',
  };

  return (
    <div
      className={cn(intensities[intensity], className)}
      style={{ animationDuration: `${duration}s` }}
    >
      {children}
    </div>
  );
};