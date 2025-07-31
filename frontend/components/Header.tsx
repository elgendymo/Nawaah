'use client';

import { Leaf, Heart, Users } from 'lucide-react';

export function Header() {
  return (
    <header className="bg-white/80 backdrop-blur-sm border-b border-emerald-100 sticky top-0 z-50">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-emerald-600 p-2 rounded-xl">
              <Leaf className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gradient">Shajrah Match</h1>
              <p className="text-sm text-emerald-600 font-arabic">شجرة</p>
            </div>
          </div>

          <div className="hidden md:flex items-center space-x-6 text-sm text-gray-600">
            <div className="flex items-center space-x-2">
              <Heart className="h-4 w-4 text-emerald-500" />
              <span>Halal & Shariah-Aligned</span>
            </div>
            <div className="flex items-center space-x-2">
              <Users className="h-4 w-4 text-emerald-500" />
              <span>Community-Driven</span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
