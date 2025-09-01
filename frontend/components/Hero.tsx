'use client';

import { TreePine, Shield, Heart, Users } from 'lucide-react';
import { IslamicCard } from '@/components/ui/IslamicCard';
import { AnimatedStar, FloatingElement } from '@/components/ui/IslamicAnimations';

export function Hero() {
  return (
    <section className="text-center py-16 md:py-24">
      <div className="max-w-4xl mx-auto">
        {/* Main Heading */}
        <div className="mb-8 relative">
          <FloatingElement delay={0} intensity="subtle" className="absolute -top-8 -left-8 hidden md:block">
            <AnimatedStar size={40} speed="slow" />
          </FloatingElement>
          <FloatingElement delay={1} intensity="subtle" className="absolute -top-12 -right-12 hidden md:block">
            <AnimatedStar size={30} speed="medium" />
          </FloatingElement>
          
          <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-4">
            Find Your{' '}
            <span className="text-gradient-islamic">Halal</span>
            {' '}Match
          </h1>
          <p className="text-xl md:text-2xl text-gray-600 mb-2">
            A faith-first marriage platform for serious Muslims
          </p>
          <p className="text-lg text-emerald-600 font-arabic mb-4 arabic-text">
            متجذّرة في القيم الإسلامية، يقوّيها الثقة، وتنمو في رحاب الأمة.
          </p>
          <p className="text-sm text-gray-500 italic mb-8">
            "Rooted in Islamic values, strengthened by trust, and nurtured within the Ummah"
          </p>
        </div>

        {/* Value Propositions */}
        <div className="grid md:grid-cols-3 gap-8 mb-12 items-stretch">
          <FloatingElement delay={0.5} intensity="subtle" className="h-full">
            <IslamicCard variant="bordered" pattern="subtle" hoverable className="text-center hover-lift h-full flex flex-col">
              <div className="bg-emerald-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                <Shield className="h-8 w-8 text-emerald-600" />
              </div>
              <h3 className="text-lg font-semibold mb-2 text-emerald-800">Shariah-Compliant</h3>
              <p className="text-gray-600 text-sm leading-relaxed">
                No endless browsing or casual chatting. Structured, respectful approach guided by Islamic principles.
              </p>
            </IslamicCard>
          </FloatingElement>

          <FloatingElement delay={0.7} intensity="subtle" className="h-full">
            <IslamicCard variant="bordered" pattern="subtle" hoverable className="text-center hover-lift h-full flex flex-col">
              <div className="bg-gold-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                <TreePine className="h-8 w-8 text-gold-600" />
              </div>
              <h3 className="text-lg font-semibold mb-2 text-gold-800">Decision-Tree Matching</h3>
              <p className="text-gray-600 text-sm leading-relaxed">
                Smart filtering based on your values and non-negotiables. Quality over quantity, always.
              </p>
            </IslamicCard>
          </FloatingElement>

          <FloatingElement delay={0.9} intensity="subtle" className="h-full">
            <IslamicCard variant="bordered" pattern="subtle" hoverable className="text-center hover-lift h-full flex flex-col">
              <div className="bg-blue-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                <Users className="h-8 w-8 text-blue-600" />
              </div>
              <h3 className="text-lg font-semibold mb-2 text-blue-800">Community-Centered</h3>
              <p className="text-gray-600 text-sm leading-relaxed">
                Match within trusted communities. Wali involvement encouraged for a traditional approach.
              </p>
            </IslamicCard>
          </FloatingElement>
        </div>

        {/* Call to Action */}
        <FloatingElement delay={1.2} intensity="subtle">
          <IslamicCard variant="gradient" pattern="arabesque" className="p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">
              Ready to Begin Your Journey?
            </h2>
            <p className="text-gray-600 mb-6 leading-relaxed">
              Join thousands of practicing Muslims who have found meaningful connections through our platform.
            </p>
            <div className="islamic-divider-dots mb-6"></div>
            <div className="flex flex-col md:flex-row items-center justify-center space-y-2 md:space-y-0 md:space-x-4 text-emerald-600">
              <div className="flex items-center space-x-2">
                <Heart className="h-4 w-4" />
                <span className="font-medium">Rooted in Faith</span>
              </div>
              <span className="hidden md:block text-emerald-400">•</span>
              <div className="flex items-center space-x-2">
                <AnimatedStar size={16} speed="slow" />
                <span className="font-medium">Grown through Clarity</span>
              </div>
              <span className="hidden md:block text-emerald-400">•</span>
              <div className="flex items-center space-x-2">
                <Heart className="h-4 w-4" />
                <span className="font-medium">Matched with Purpose</span>
              </div>
            </div>
          </IslamicCard>
        </FloatingElement>
      </div>
    </section>
  );
}
