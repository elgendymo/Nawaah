import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Golden ratio utilities for Islamic design
export const goldenRatio = 1.618;

export function getGoldenSize(base: number, steps: number = 1): number {
  return Math.round(base * Math.pow(goldenRatio, steps));
}

// Generate Islamic color palette variations
export function generateIslamicPalette(baseColor: string, theme: 'light' | 'dark' = 'light') {
  // This is a simplified version - in production, use a proper color manipulation library
  const variations = {
    light: {
      50: `${baseColor}10`,
      100: `${baseColor}20`,
      200: `${baseColor}30`,
      300: `${baseColor}50`,
      400: `${baseColor}70`,
      500: baseColor,
      600: `${baseColor}E0`,
      700: `${baseColor}D0`,
      800: `${baseColor}B0`,
      900: `${baseColor}90`,
    },
    dark: {
      50: `${baseColor}90`,
      100: `${baseColor}B0`,
      200: `${baseColor}D0`,
      300: `${baseColor}E0`,
      400: baseColor,
      500: `${baseColor}70`,
      600: `${baseColor}50`,
      700: `${baseColor}30`,
      800: `${baseColor}20`,
      900: `${baseColor}10`,
    },
  };
  return variations[theme];
}

// Format Arabic text for proper display
export function formatArabicText(text: string): string {
  // Add proper RTL marks and formatting
  return `\u202B${text}\u202C`;
}

// Get appropriate greeting based on time of day
export function getIslamicGreeting(): string {
  const hour = new Date().getHours();
  
  if (hour < 5) return 'May your night be peaceful';
  if (hour < 12) return 'Good morning, may your day be blessed';
  if (hour < 15) return 'Good afternoon, may Allah grant you success';
  if (hour < 18) return 'Good afternoon, may your evening be serene';
  if (hour < 21) return 'Good evening, may you find tranquility';
  return 'May your night be peaceful';
}

// Calculate prayer times (simplified - use proper calculation library in production)
export function getNextPrayerTime(): { name: string; time: string; remaining: string } {
  const now = new Date();
  const prayers = [
    { name: 'Fajr', hour: 5, minute: 30 },
    { name: 'Dhuhr', hour: 12, minute: 30 },
    { name: 'Asr', hour: 15, minute: 45 },
    { name: 'Maghrib', hour: 18, minute: 15 },
    { name: 'Isha', hour: 20, minute: 0 },
  ];

  for (const prayer of prayers) {
    const prayerTime = new Date(now);
    prayerTime.setHours(prayer.hour, prayer.minute, 0, 0);
    
    if (prayerTime > now) {
      const diff = prayerTime.getTime() - now.getTime();
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      
      return {
        name: prayer.name,
        time: `${prayer.hour.toString().padStart(2, '0')}:${prayer.minute.toString().padStart(2, '0')}`,
        remaining: hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`,
      };
    }
  }

  // If all prayers passed, return Fajr of next day
  return {
    name: 'Fajr',
    time: '05:30',
    remaining: 'Tomorrow',
  };
}

// Generate initials for avatar with Arabic support
export function getInitials(name: string): string {
  const arabicRegex = /[\u0600-\u06FF]/;
  
  if (arabicRegex.test(name)) {
    // For Arabic names, take first character
    return name.charAt(0);
  }
  
  // For Latin names, take first letter of first and last name
  const parts = name.trim().split(' ').filter(part => part.length > 0);
  if (parts.length >= 2) {
    return `${parts[0]?.charAt(0) || ''}${parts[parts.length - 1]?.charAt(0) || ''}`.toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
}

// Format date in Islamic calendar (simplified)
export function formatIslamicDate(date: Date): string {
  // This is a placeholder - use a proper Hijri calendar library in production
  const options: Intl.DateTimeFormatOptions = {
    calendar: 'islamic',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  };
  
  try {
    return new Intl.DateTimeFormat('en-US-u-ca-islamic', options).format(date);
  } catch {
    // Fallback to Gregorian if Islamic calendar not supported
    return date.toLocaleDateString('en-US', { 
      day: 'numeric', 
      month: 'long', 
      year: 'numeric' 
    });
  }
}

// Check if content should be blurred for modesty
export function shouldBlurContent(
  contentType: 'image' | 'video' | 'profile',
  userPreference: 'strict' | 'moderate' | 'relaxed' = 'moderate',
  hasPermission: boolean = false
): boolean {
  if (hasPermission) return false;
  
  const blurRules = {
    strict: ['image', 'video', 'profile'],
    moderate: ['image', 'video'],
    relaxed: ['video'],
  };
  
  return blurRules[userPreference].includes(contentType);
}

// Generate appropriate match message
export function getMatchMessage(percentage: number): { text: string; color: string } {
  if (percentage >= 90) {
    return { 
      text: 'Exceptional Match - MashAllah!', 
      color: 'text-emerald-600' 
    };
  }
  if (percentage >= 75) {
    return { 
      text: 'Strong Compatibility', 
      color: 'text-emerald-500' 
    };
  }
  if (percentage >= 60) {
    return { 
      text: 'Good Potential', 
      color: 'text-blue-600' 
    };
  }
  if (percentage >= 45) {
    return { 
      text: 'Worth Exploring', 
      color: 'text-amber-600' 
    };
  }
  return { 
    text: 'Different Paths', 
    color: 'text-gray-600' 
  };
}