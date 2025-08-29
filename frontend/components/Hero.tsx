'use client';

import { TreePine, Shield, Heart, Users } from 'lucide-react';

export function Hero() {
  return (
    <section className="text-center py-16 md:py-24">
      <div className="max-w-4xl mx-auto">
        {/* Main Heading */}
        <div className="mb-8">
          <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-4">
            Find Your{' '}
            <span className="text-gradient">Halal</span>
            {' '}Match
          </h1>
          <p className="text-xl md:text-2xl text-gray-600 mb-2">
            A faith-first marriage platform for serious Muslims
          </p>
          <p className="text-lg text-emerald-600 font-arabic mb-8">
            جذورها في القيم الإسلامية ، تنمو من خلال الوضوح ، تتطابق مع الغرض
          </p>
        </div>

        {/* Value Propositions */}
        <div className="grid md:grid-cols-3 gap-8 mb-12">
          <div className="card text-center">
            <div className="bg-emerald-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
              <Shield className="h-8 w-8 text-emerald-600" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Shariah-Compliant</h3>
            <p className="text-gray-600 text-sm">
              No endless browsing or casual chatting. Structured, respectful approach to finding your life partner.
            </p>
          </div>

          <div className="card text-center">
            <div className="bg-gold-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
              <TreePine className="h-8 w-8 text-gold-600" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Decision-Tree Matching</h3>
            <p className="text-gray-600 text-sm">
              Smart filtering based on your values and non-negotiables. Quality over quantity.
            </p>
          </div>

          <div className="card text-center">
            <div className="bg-sage-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
              <Users className="h-8 w-8 text-sage-600" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Community-Centered</h3>
            <p className="text-gray-600 text-sm">
              Match within trusted communities. Wali involvement encouraged for a traditional approach.
            </p>
          </div>
        </div>

        {/* Call to Action */}
        <div className="bg-gradient-to-r from-emerald-50 to-green-50 rounded-2xl p-8 border border-emerald-100">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            Ready to Begin Your Journey?
          </h2>
          <p className="text-gray-600 mb-6">
            Join thousands of practicing Muslims who have found meaningful connections through our platform.
          </p>
          <div className="flex items-center justify-center space-x-2 text-emerald-600">
            <Heart className="h-5 w-5" />
            <span className="font-medium">Rooted in Faith • Grown through Clarity • Matched with Purpose</span>
            <Heart className="h-5 w-5" />
          </div>
        </div>
      </div>
    </section>
  );
}
