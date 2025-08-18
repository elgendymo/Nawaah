import { Heart, Users } from 'lucide-react';
import Image from 'next/image';

'use client';

export function Header() {
  return (
    <header className="bg-white/80 backdrop-blur-sm border-b border-emerald-100 sticky top-0 z-50">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Image
              src="/assets/photos/nawaah-logo.png"
              alt="Nawaah Logo"
              width={40}
              height={40}
              className="rounded-xl object-contain"
              quality={100}
              priority
              unoptimized={false}
              style={{
                imageRendering: 'crisp-edges',
              }}
            />
            <div>
              <h1 className="text-xl font-bold text-gradient">Nawaah</h1>
              <p className="text-sm text-emerald-600 font-arabic">نواة</p>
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
