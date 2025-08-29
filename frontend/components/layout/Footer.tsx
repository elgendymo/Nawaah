'use client';

import Image from 'next/image';
import { Heart, Shield, Users, Mail } from 'lucide-react';

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-sage-50 border-t border-sage-200 mt-auto">
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand Section */}
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center space-x-3 mb-4">
              <Image
                src="/assets/photos/nawaah-logo.png"
                alt="Nawaah Logo"
                width={32}
                height={32}
                className="rounded-lg object-contain"
                quality={100}
              />
              <div>
                <h3 className="text-lg font-bold text-gradient">Nawaah</h3>
                <p className="text-sm text-emerald-600 font-arabic">نواة</p>
              </div>
            </div>
            <p className="text-sage-600 text-sm leading-relaxed mb-4">
              Building meaningful connections through shared values and authentic relationships. 
              A platform designed for the Muslim community, by the Muslim community.
            </p>
            <div className="flex items-center space-x-4 text-sm">
              <div className="flex items-center space-x-2 text-sage-600">
                <Shield className="h-4 w-4 text-emerald-500" />
                <span>Halal & Privacy-First</span>
              </div>
              <div className="flex items-center space-x-2 text-sage-600">
                <Users className="h-4 w-4 text-emerald-500" />
                <span>Community-Driven</span>
              </div>
            </div>
          </div>

          {/* Values Section */}
          <div>
            <h4 className="font-semibold text-sage-800 mb-4">Our Values</h4>
            <ul className="space-y-2 text-sm text-sage-600">
              <li>Authenticity</li>
              <li>Privacy & Respect</li>
              <li>Community First</li>
              <li>Islamic Principles</li>
            </ul>
          </div>

          {/* Contact Section */}
          <div>
            <h4 className="font-semibold text-sage-800 mb-4">Support</h4>
            <div className="space-y-2 text-sm text-sage-600">
              <div className="flex items-center space-x-2">
                <Mail className="h-4 w-4" />
                <span>Community Support</span>
              </div>
              <div className="mt-3">
                <p className="text-xs text-sage-500">
                  Contact your community organizer for assistance with access codes or account issues.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Section */}
        <div className="border-t border-sage-200 mt-8 pt-6 flex flex-col md:flex-row justify-between items-center">
          <div className="flex items-center space-x-2 text-sm text-sage-600 mb-4 md:mb-0">
            <span>© {currentYear} Nawaah</span>
            <span>•</span>
            <span>Made with</span>
            <Heart className="h-4 w-4 text-emerald-500 fill-current" />
            <span>for the Ummah</span>
          </div>
          
          <div className="flex items-center space-x-6 text-xs text-sage-500">
            <button className="hover:text-sage-700 transition-colors">Privacy</button>
            <button className="hover:text-sage-700 transition-colors">Terms</button>
            <button className="hover:text-sage-700 transition-colors">Community Guidelines</button>
          </div>
        </div>
      </div>
    </footer>
  );
}