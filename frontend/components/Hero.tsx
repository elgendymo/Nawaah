'use client';

import { TreePine, Shield, Heart, Users } from 'lucide-react';
import { memo, useState, useCallback, useEffect } from 'react';
import { IslamicCard } from '@/components/ui/IslamicCard';
import { AnimatedStar } from '@/components/ui/IslamicAnimations';

interface HeroProps {
  /** Additional CSS classes */
  className?: string;
  /** Variant for different styling contexts */
  variant?: 'default' | 'minimal' | 'compact';
  /** Whether to enable animations (can be disabled for reduced motion) */
  enableAnimations?: boolean;
}

interface ValueProposition {
  id: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  iconBgColor: string;
  iconColor: string;
  titleColor: string;
  title: string;
  description: string;
  delay: number;
}

/**
 * Hero section component for the landing page
 * Features Islamic-themed animations, accessibility support, and responsive design
 */
export const Hero = memo(function Hero({ 
  className = '',
  variant = 'default',
  enableAnimations = true
}: HeroProps) {
  const [animationsLoaded, setAnimationsLoaded] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  /**
   * Detects user's motion preferences and animation capabilities
   * Respects prefers-reduced-motion setting for accessibility
   */
  useEffect(() => {
    // Check for reduced motion preference
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mediaQuery.matches);
    
    const handleMotionChange = (e: MediaQueryListEvent) => {
      setReducedMotion(e.matches);
    };
    
    mediaQuery.addListener(handleMotionChange);
    
    // Set animations as loaded after a brief delay
    const timer = setTimeout(() => {
      setAnimationsLoaded(true);
    }, 100);

    return () => {
      mediaQuery.removeListener(handleMotionChange);
      clearTimeout(timer);
    };
  }, []);

  /**
   * Determines if animations should be active based on preferences and props
   */
  const shouldAnimate = useCallback(() => {
    return enableAnimations && !reducedMotion && animationsLoaded;
  }, [enableAnimations, reducedMotion, animationsLoaded]);

  /**
   * Value propositions data with proper typing and accessibility
   */
  const valuePropositions: ValueProposition[] = [
    {
      id: 'shariah-compliant',
      icon: Shield,
      iconBgColor: 'bg-emerald-100',
      iconColor: 'text-emerald-600',
      titleColor: 'text-emerald-800',
      title: 'Shariah-Compliant',
      description: 'No endless browsing or casual chatting. Structured, respectful approach guided by Islamic principles.',
      delay: 0.5
    },
    {
      id: 'decision-tree-matching',
      icon: TreePine,
      iconBgColor: 'bg-gold-100',
      iconColor: 'text-gold-600',
      titleColor: 'text-gold-800',
      title: 'Decision-Tree Matching',
      description: 'Smart filtering based on your values and non-negotiables. Quality over quantity, always.',
      delay: 0.7
    },
    {
      id: 'community-centered',
      icon: Users,
      iconBgColor: 'bg-blue-100',
      iconColor: 'text-blue-600',
      titleColor: 'text-blue-800',
      title: 'Community-Centered',
      description: 'Match within trusted communities. Wali involvement encouraged for a traditional approach.',
      delay: 0.9
    }
  ];

  /**
   * Renders a floating animation wrapper with error boundaries
   */
  const renderFloatingElement = useCallback((
    delay: number,
    children: React.ReactNode,
    className: string = ''
  ) => {
    if (!shouldAnimate()) {
      return <div className={className}>{children}</div>;
    }

    // For now, just return the children in a div due to React type compatibility issues
    // TODO: Fix FloatingElement React types compatibility
    return <div className={className}>{children}</div>;
  }, [shouldAnimate]);

  /**
   * Renders an animated star with error boundaries
   */
  const renderAnimatedStar = useCallback((
    size: number,
    speed: 'slow' | 'medium' | 'fast' = 'slow',
    className: string = ''
  ) => {
    if (!shouldAnimate()) {
      return (
        <div 
          className={`w-4 h-4 bg-emerald-200 rounded-full ${className}`}
          role="img"
          aria-label="Decorative star"
        />
      );
    }

    try {
      return (
        <AnimatedStar 
          size={size} 
          speed={speed}
        />
      );
    } catch {
      // Fallback if AnimatedStar fails
      return (
        <div 
          className={`bg-emerald-200 rounded-full ${className}`}
          style={{ width: size, height: size }}
          role="img"
          aria-label="Decorative star"
        />
      );
    }
  }, [shouldAnimate]);

  /**
   * Renders value proposition cards with proper accessibility
   */
  const renderValueProposition = useCallback((prop: ValueProposition) => {
    const IconComponent = prop.icon;
    
    return (
      <div key={prop.id} className="h-full">
        {renderFloatingElement(
          prop.delay,
          <IslamicCard 
            variant="bordered" 
            hoverable 
            className="text-center hover-lift h-full flex flex-col"
            aria-labelledby={`${prop.id}-heading`}
          >
            <div 
              className={`${prop.iconBgColor} p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center`}
              role="img"
              aria-label={`${prop.title} feature icon`}
            >
              <IconComponent 
                className={`h-8 w-8 ${prop.iconColor}`} 
                aria-hidden={true}
              />
            </div>
            <h3 
              id={`${prop.id}-heading`}
              className={`text-lg font-semibold mb-2 ${prop.titleColor}`}
              role="heading"
              aria-level={3}
            >
              {prop.title}
            </h3>
            <p className="text-gray-600 text-sm leading-relaxed flex-grow">
              {prop.description}
            </p>
          </IslamicCard>,
          'h-full'
        )}
      </div>
    );
  }, [renderFloatingElement]);

  // Container classes based on variant
  const containerClasses = [
    'text-center',
    variant === 'compact' ? 'py-8 md:py-12' : variant === 'minimal' ? 'py-12 md:py-16' : 'py-16 md:py-24',
    className
  ].filter(Boolean).join(' ');

  const headingSize = variant === 'compact' ? 'text-3xl md:text-4xl' : 'text-4xl md:text-6xl';
  const subtitleSize = variant === 'compact' ? 'text-lg md:text-xl' : 'text-xl md:text-2xl';

  return (
    <section 
      className={containerClasses}
      role="banner"
      aria-labelledby="hero-heading"
    >
      <div className="max-w-4xl mx-auto">
        {/* Main Heading */}
        <header className="mb-8 relative">
          {/* Decorative Elements */}
          {shouldAnimate() && (
            <>
              <div className="absolute -top-8 -left-8 hidden md:block" aria-hidden="true">
                {renderFloatingElement(0, renderAnimatedStar(40, 'slow'))}
              </div>
              <div className="absolute -top-12 -right-12 hidden md:block" aria-hidden="true">
                {renderFloatingElement(1, renderAnimatedStar(30, 'medium'))}
              </div>
            </>
          )}
          
          <h1 
            id="hero-heading"
            className={`${headingSize} font-bold text-gray-900 mb-4`}
            role="heading"
            aria-level={1}
          >
            Find Your{' '}
            <span className="text-gradient-islamic" aria-label="Halal">Halal</span>
            {' '}Match
          </h1>
          
          <p 
            className={`${subtitleSize} text-gray-600 mb-2`}
            role="doc-subtitle"
          >
            A faith-first marriage platform for serious Muslims
          </p>
          
          <p 
            className="text-lg text-emerald-600 font-arabic mb-4 arabic-text"
            lang="ar"
            dir="rtl"
            aria-label="Arabic description: Rooted in Islamic values, strengthened by trust, and nurtured within the Ummah"
          >
            متجذّرة في القيم الإسلامية، يقوّيها الثقة، وتنمو في رحاب الأمة.
          </p>
          
          <p 
            className="text-sm text-gray-500 italic mb-8"
            role="doc-subtitle"
          >
            "Rooted in Islamic values, strengthened by trust, and nurtured within the Ummah"
          </p>
        </header>

        {/* Value Propositions */}
        <section 
          className="grid md:grid-cols-3 gap-8 mb-12 items-stretch"
          role="region"
          aria-labelledby="features-heading"
        >
          <h2 id="features-heading" className="sr-only">Platform Features</h2>
          {valuePropositions.map(renderValueProposition)}
        </section>

        {/* Call to Action */}
        <section 
          role="region"
          aria-labelledby="cta-heading"
        >
          {renderFloatingElement(
            1.2,
            <IslamicCard 
              variant="elevated" 
              className="p-8"
              aria-labelledby="cta-heading"
            >
              <h2 
                id="cta-heading"
                className="text-2xl font-bold text-gray-900 mb-4"
                role="heading"
                aria-level={2}
              >
                Ready to Begin Your Journey?
              </h2>
              
              <p className="text-gray-600 mb-6 leading-relaxed">
                Join thousands of practicing Muslims who have found meaningful connections through our platform.
              </p>
              
              <div 
                className="islamic-divider-dots mb-6"
                role="separator"
                aria-hidden="true"
              />
              
              <div 
                className="flex flex-col md:flex-row items-center justify-center space-y-2 md:space-y-0 md:space-x-4 text-emerald-600"
                role="list"
                aria-label="Platform values"
              >
                <div 
                  className="flex items-center space-x-2"
                  role="listitem"
                >
                  <Heart className="h-4 w-4" aria-hidden="true" />
                  <span className="font-medium">Rooted in Faith</span>
                </div>
                
                <span className="hidden md:block text-emerald-400" aria-hidden="true">•</span>
                
                <div 
                  className="flex items-center space-x-2"
                  role="listitem"
                >
                  {renderAnimatedStar(16, 'slow')}
                  <span className="font-medium">Grown through Clarity</span>
                </div>
                
                <span className="hidden md:block text-emerald-400" aria-hidden="true">•</span>
                
                <div 
                  className="flex items-center space-x-2"
                  role="listitem"
                >
                  <Heart className="h-4 w-4" aria-hidden="true" />
                  <span className="font-medium">Matched with Purpose</span>
                </div>
              </div>
            </IslamicCard>
          )}
        </section>
      </div>

      {/* Screen reader announcements */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {reducedMotion && 'Animations disabled due to motion preferences'}
        {!animationsLoaded && enableAnimations && 'Loading interactive elements'}
      </div>
    </section>
  );
});

Hero.displayName = 'Hero';

export default Hero;

// Type exports for external use
export type { HeroProps };