'use client';

import Image from 'next/image';
import { Heart } from 'lucide-react';

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-sage-50 border-t border-sage-200 mt-auto">
      <div className="container mx-auto px-4 py-6">
        <div className="flex flex-col md:flex-row items-center justify-between space-y-4 md:space-y-0">
          {/* Brand Section */}
          <div className="flex items-center space-x-3">
            <Image
              src="/assets/photos/nawaah-logo.png"
              alt="Nawaah Logo"
              width={24}
              height={24}
              className="rounded-lg object-contain"
              quality={100}
            />
            <div>
              <span className="text-sm font-semibold text-gradient">Nawaah</span>
              <span className="text-xs text-emerald-600 font-arabic ml-2">نواة</span>
            </div>
          </div>

          {/* Copyright */}
          <div className="flex items-center space-x-2 text-sm text-sage-600">
            <span>© {currentYear} Nawaah</span>
            <span>•</span>
            <span>Made with</span>
            <Heart className="h-4 w-4 text-emerald-500 fill-current" />
            <span>for the Ummah</span>
          </div>

          {/* Links */}
          <div className="flex items-center space-x-4 text-xs text-sage-500">
            <button className="hover:text-sage-700 transition-colors">Privacy</button>
            <button className="hover:text-sage-700 transition-colors">Terms</button>
          </div>
        </div>
      </div>
    </footer>
  );
}