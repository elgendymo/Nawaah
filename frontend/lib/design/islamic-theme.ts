/**
 * Islamic Design System
 * Based on Islamic art principles: geometry, arabesque, calligraphy, and nature
 */

export const islamicTheme = {
  // Colors inspired by Islamic art and nature
  colors: {
    // Primary - Emerald (Paradise)
    emerald: {
      50: '#ecfdf5',
      100: '#d1fae5',
      200: '#a7f3d0',
      300: '#6ee7b7',
      400: '#34d399',
      500: '#10b981',
      600: '#059669',
      700: '#047857',
      800: '#065f46',
      900: '#064e3b',
    },
    // Secondary - Gold (Divine light)
    gold: {
      50: '#fffbeb',
      100: '#fef3c7',
      200: '#fde68a',
      300: '#fcd34d',
      400: '#fbbf24',
      500: '#f59e0b',
      600: '#d97706',
      700: '#b45309',
      800: '#92400e',
      900: '#78350f',
    },
    // Accent - Deep Blue (Night sky, spirituality)
    navy: {
      50: '#eff6ff',
      100: '#dbeafe',
      200: '#bfdbfe',
      300: '#93c5fd',
      400: '#60a5fa',
      500: '#3b82f6',
      600: '#2563eb',
      700: '#1d4ed8',
      800: '#1e40af',
      900: '#1e3a8a',
    },
    // Neutral - Warm grays
    sage: {
      50: '#f9fafb',
      100: '#f3f4f6',
      200: '#e5e7eb',
      300: '#d1d5db',
      400: '#9ca3af',
      500: '#6b7280',
      600: '#4b5563',
      700: '#374151',
      800: '#1f2937',
      900: '#111827',
    },
    // Modesty colors for gender-specific UI
    rose: {
      50: '#fff1f2',
      100: '#ffe4e6',
      200: '#fecdd3',
      300: '#fda4af',
      400: '#fb7185',
      500: '#f43f5e',
    },
    teal: {
      50: '#f0fdfa',
      100: '#ccfbf1',
      200: '#99f6e4',
      300: '#5eead4',
      400: '#2dd4bf',
      500: '#14b8a6',
    },
  },

  // Typography inspired by Arabic calligraphy
  typography: {
    fonts: {
      arabic: '"Amiri", "Scheherazade New", "Noto Naskh Arabic", serif',
      heading: '"Playfair Display", "Amiri", serif',
      body: '"Inter", "Noto Sans Arabic", system-ui, sans-serif',
      mono: '"JetBrains Mono", "Courier New", monospace',
    },
    sizes: {
      xs: '0.75rem',    // 12px
      sm: '0.875rem',   // 14px
      base: '1rem',     // 16px
      lg: '1.125rem',   // 18px
      xl: '1.25rem',    // 20px
      '2xl': '1.5rem',  // 24px
      '3xl': '1.875rem',// 30px
      '4xl': '2.25rem', // 36px
      '5xl': '3rem',    // 48px
    },
    weights: {
      light: 300,
      normal: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
    },
    lineHeights: {
      tight: 1.25,
      normal: 1.5,
      relaxed: 1.75,
      loose: 2,
    },
  },

  // Spacing based on golden ratio (1.618)
  spacing: {
    goldenRatio: 1.618,
    base: 8, // Base unit in pixels
    scale: {
      xs: 4,    // 0.5x base
      sm: 8,    // 1x base
      md: 13,   // ~1.618x base
      lg: 21,   // ~2.618x base
      xl: 34,   // ~4.236x base
      '2xl': 55,// ~6.854x base
      '3xl': 89,// ~11.09x base
    },
  },

  // Border radius inspired by Islamic arches
  borderRadius: {
    none: '0',
    sm: '0.25rem',
    base: '0.5rem',
    md: '0.75rem',
    lg: '1rem',
    xl: '1.5rem',
    '2xl': '2rem',
    arch: '50% 50% 0 0', // Islamic arch shape
    full: '9999px',
  },

  // Shadows for depth and elegance
  shadows: {
    none: 'none',
    sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    base: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
    md: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
    xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
    glow: '0 0 20px rgba(16, 185, 129, 0.3)',
    inner: 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.06)',
  },

  // Animation timings
  animation: {
    durations: {
      fast: '150ms',
      base: '300ms',
      slow: '500ms',
      slower: '700ms',
    },
    easings: {
      linear: 'linear',
      in: 'cubic-bezier(0.4, 0, 1, 1)',
      out: 'cubic-bezier(0, 0, 0.2, 1)',
      inOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
      bounce: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
    },
  },

  // Breakpoints for responsive design
  breakpoints: {
    sm: '640px',
    md: '768px',
    lg: '1024px',
    xl: '1280px',
    '2xl': '1536px',
  },

  // Z-index scale
  zIndex: {
    base: 0,
    dropdown: 10,
    sticky: 20,
    fixed: 30,
    modalBackdrop: 40,
    modal: 50,
    popover: 60,
    tooltip: 70,
    notification: 80,
  },
};

// Geometric pattern generators
export const patterns = {
  // Eight-pointed star (common in Islamic art)
  eightPointedStar: (size: number = 100, color: string = '#10b981') => `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <g transform="translate(50,50)">
        <polygon points="0,-35 10,-10 35,0 10,10 0,35 -10,10 -35,0 -10,-10" 
                 fill="${color}" opacity="0.1" />
        <polygon points="0,-35 10,-10 35,0 10,10 0,35 -10,10 -35,0 -10,-10" 
                 fill="none" stroke="${color}" stroke-width="0.5" 
                 transform="rotate(45)" />
      </g>
    </svg>
  `,

  // Arabesque pattern
  arabesque: (color: string = '#10b981') => `
    <svg width="200" height="200" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="arabesque" x="0" y="0" width="50" height="50" patternUnits="userSpaceOnUse">
          <circle cx="25" cy="25" r="20" fill="none" stroke="${color}" stroke-width="0.5" opacity="0.2"/>
          <circle cx="0" cy="0" r="20" fill="none" stroke="${color}" stroke-width="0.5" opacity="0.2"/>
          <circle cx="50" cy="0" r="20" fill="none" stroke="${color}" stroke-width="0.5" opacity="0.2"/>
          <circle cx="0" cy="50" r="20" fill="none" stroke="${color}" stroke-width="0.5" opacity="0.2"/>
          <circle cx="50" cy="50" r="20" fill="none" stroke="${color}" stroke-width="0.5" opacity="0.2"/>
        </pattern>
      </defs>
      <rect width="200" height="200" fill="url(#arabesque)" />
    </svg>
  `,

  // Hexagonal pattern (common in Islamic tiles)
  hexagon: (color: string = '#10b981') => `
    <svg width="100" height="100" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="hexagon" x="0" y="0" width="60" height="52" patternUnits="userSpaceOnUse">
          <polygon points="30,1 45,10 45,28 30,37 15,28 15,10" 
                   fill="none" stroke="${color}" stroke-width="0.5" opacity="0.15"/>
        </pattern>
      </defs>
      <rect width="100" height="100" fill="url(#hexagon)" />
    </svg>
  `,
};

// Islamic quotes for inspiration
export const islamicQuotes = [
  {
    arabic: 'وَجَعَلْنَاكُمْ شُعُوبًا وَقَبَائِلَ لِتَعَارَفُوا',
    english: 'And We have made you into nations and tribes so that you may know one another',
    source: 'Quran 49:13',
  },
  {
    arabic: 'وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُم مِّنْ أَنفُسِكُمْ أَزْوَاجًا',
    english: 'And of His signs is that He created for you from yourselves mates',
    source: 'Quran 30:21',
  },
  {
    arabic: 'خَيْرُكُمْ خَيْرُكُمْ لِأَهْلِهِ',
    english: 'The best of you are those who are best to their families',
    source: 'Hadith',
  },
];

// Prayer time awareness
export const prayerTimes = {
  fajr: 'Dawn Prayer',
  dhuhr: 'Noon Prayer',
  asr: 'Afternoon Prayer',
  maghrib: 'Sunset Prayer',
  isha: 'Night Prayer',
};

// Gender-appropriate themes
export const genderThemes = {
  male: {
    primary: islamicTheme.colors.teal,
    secondary: islamicTheme.colors.navy,
    accent: islamicTheme.colors.emerald,
  },
  female: {
    primary: islamicTheme.colors.rose,
    secondary: islamicTheme.colors.gold,
    accent: islamicTheme.colors.emerald,
  },
  neutral: {
    primary: islamicTheme.colors.emerald,
    secondary: islamicTheme.colors.gold,
    accent: islamicTheme.colors.navy,
  },
};