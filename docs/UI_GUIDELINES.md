# 🎨 UI/UX Guidelines

## Design Philosophy

Shajrah Match follows Islamic design principles emphasizing modesty, trust, and community while providing a modern, accessible user experience. The design system reflects the platform's commitment to halal matrimony through thoughtful visual choices.

## Core Design Principles

### 1. Islamic Aesthetic Values
- **Modesty (Haya)**: Clean, respectful design without unnecessary embellishments
- **Trust (Amanah)**: Professional, trustworthy visual language
- **Community (Ummah)**: Warm, welcoming, and inclusive design elements
- **Clarity (Wuduh)**: Clear information hierarchy and intuitive navigation

### 2. User Experience Principles
- **Mobile-First**: Responsive design prioritizing mobile experience
- **Accessibility**: WCAG 2.1 AA compliance for inclusive design
- **Performance**: Fast loading and smooth interactions
- **Privacy**: Visual cues emphasizing data protection and privacy

## Color System

### Primary Islamic Color Palette

```css
/* Emerald Green - Primary Brand Color */
:root {
  --emerald-50: #ecfdf5;   /* Light backgrounds, hover states */
  --emerald-100: #d1fae5;  /* Subtle accents */
  --emerald-200: #a7f3d0;  /* Border highlights */
  --emerald-300: #6ee7b7;  /* Disabled states */
  --emerald-400: #34d399;  /* Interactive elements */
  --emerald-500: #10b981;  /* Primary actions */
  --emerald-600: #059669;  /* Primary hover */
  --emerald-700: #047857;  /* Primary active */
  --emerald-800: #065f46;  /* Dark mode primary */
  --emerald-900: #064e3b;  /* Headings, emphasis */
}

/* Gold - Secondary Accent Color */
:root {
  --gold-50: #fffbeb;      /* Light backgrounds */
  --gold-100: #fef3c7;     /* Subtle highlights */
  --gold-200: #fde68a;     /* Border accents */
  --gold-300: #fcd34d;     /* Warning states */
  --gold-400: #fbbf24;     /* Accent elements */
  --gold-500: #f59e0b;     /* Secondary actions */
  --gold-600: #d97706;     /* Secondary hover */
  --gold-700: #b45309;     /* Secondary active */
  --gold-800: #92400e;     /* Dark mode secondary */
  --gold-900: #78350f;     /* Dark emphasis */
}

/* Sage - Neutral Color */
:root {
  --sage-50: #f6f7f6;      /* Page backgrounds */
  --sage-100: #e3e6e3;     /* Card backgrounds */
  --sage-200: #c7cdc7;     /* Border colors */
  --sage-300: #a4aea4;     /* Placeholder text */
  --sage-400: #7d8a7d;     /* Secondary text */
  --sage-500: #636f63;     /* Body text */
  --sage-600: #4f5a4f;     /* Headings */
  --sage-700: #414a41;     /* Dark text */
  --sage-800: #363d36;     /* High contrast */
  --sage-900: #2f342f;     /* Maximum contrast */
}
```

### Semantic Colors

```css
/* Status and Feedback Colors */
:root {
  --success-50: #f0fdf4;
  --success-500: #22c55e;
  --success-600: #16a34a;
  
  --warning-50: #fffbeb;
  --warning-500: #f59e0b;
  --warning-600: #d97706;
  
  --error-50: #fef2f2;
  --error-500: #ef4444;
  --error-600: #dc2626;
  
  --info-50: #eff6ff;
  --info-500: #3b82f6;
  --info-600: #2563eb;
}
```

### Color Usage Guidelines

```mermaid
graph LR
    subgraph "Primary Actions"
        A[emerald-600] --> B[Buttons]
        A --> C[Links]
        A --> D[CTAs]
    end
    
    subgraph "Backgrounds"
        E[emerald-50] --> F[Page Background]
        G[sage-50] --> H[Card Background]
        I[white] --> J[Form Fields]
    end
    
    subgraph "Text Hierarchy"
        K[sage-900] --> L[Headings]
        M[sage-700] --> N[Body Text]
        O[sage-500] --> P[Secondary Text]
        Q[sage-300] --> R[Placeholder]
    end
    
    subgraph "Accents"
        S[gold-500] --> T[Highlights]
        S --> U[Success States]
        S --> V[Special Elements]
    end
```

## Typography System

### Font Stack

```css
/* Primary Font - Inter */
.font-sans {
  font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
}

/* Arabic Font - Amiri */
.font-arabic {
  font-family: 'Amiri', 'Times New Roman', serif;
  direction: rtl; /* Right-to-left for Arabic text */
}

/* Monospace - Code/Data */
.font-mono {
  font-family: 'SF Mono', Monaco, 'Cascadia Code', 'Roboto Mono', monospace;
}
```

### Type Scale

```css
/* Responsive Typography Scale */
:root {
  /* Mobile-first sizing */
  --text-xs: 0.75rem;    /* 12px - Small labels */
  --text-sm: 0.875rem;   /* 14px - Secondary text */
  --text-base: 1rem;     /* 16px - Body text */
  --text-lg: 1.125rem;   /* 18px - Large body */
  --text-xl: 1.25rem;    /* 20px - Small headings */
  --text-2xl: 1.5rem;    /* 24px - Section headings */
  --text-3xl: 1.875rem;  /* 30px - Page headings */
  --text-4xl: 2.25rem;   /* 36px - Hero headings */
  --text-5xl: 3rem;      /* 48px - Display headings */
}

/* Desktop scaling */
@media (min-width: 768px) {
  :root {
    --text-lg: 1.25rem;   /* 20px */
    --text-xl: 1.5rem;    /* 24px */
    --text-2xl: 1.875rem; /* 30px */
    --text-3xl: 2.25rem;  /* 36px */
    --text-4xl: 3rem;     /* 48px */
    --text-5xl: 4rem;     /* 64px */
  }
}
```

### Typography Classes

```css
/* Heading Styles */
.heading-hero {
  font-size: var(--text-5xl);
  font-weight: 700;
  line-height: 1.1;
  color: var(--sage-900);
  letter-spacing: -0.025em;
}

.heading-section {
  font-size: var(--text-3xl);
  font-weight: 600;
  line-height: 1.2;
  color: var(--sage-800);
}

.heading-card {
  font-size: var(--text-xl);
  font-weight: 600;
  line-height: 1.3;
  color: var(--sage-700);
}

/* Body Text Styles */
.text-body {
  font-size: var(--text-base);
  line-height: 1.6;
  color: var(--sage-600);
}

.text-secondary {
  font-size: var(--text-sm);
  line-height: 1.5;
  color: var(--sage-500);
}

.text-caption {
  font-size: var(--text-xs);
  line-height: 1.4;
  color: var(--sage-400);
}
```

## Component Design System

### Buttons

```css
/* Primary Button */
.btn-primary {
  background: linear-gradient(135deg, var(--emerald-500), var(--emerald-600));
  color: white;
  font-weight: 500;
  padding: 0.75rem 1.5rem;
  border-radius: 0.75rem;
  border: none;
  transition: all 0.2s ease;
  box-shadow: 0 2px 15px -3px rgba(16, 185, 129, 0.2);
}

.btn-primary:hover {
  background: linear-gradient(135deg, var(--emerald-600), var(--emerald-700));
  box-shadow: 0 4px 20px -2px rgba(16, 185, 129, 0.3);
  transform: translateY(-1px);
}

/* Secondary Button */
.btn-secondary {
  background: white;
  color: var(--emerald-600);
  font-weight: 500;
  padding: 0.75rem 1.5rem;
  border-radius: 0.75rem;
  border: 2px solid var(--emerald-600);
  transition: all 0.2s ease;
}

.btn-secondary:hover {
  background: var(--emerald-50);
  border-color: var(--emerald-700);
  color: var(--emerald-700);
}

/* Outline Button */
.btn-outline {
  background: transparent;
  color: var(--emerald-600);
  font-weight: 500;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  border: 1px solid var(--emerald-300);
  transition: all 0.2s ease;
}

.btn-outline:hover {
  background: var(--emerald-50);
  border-color: var(--emerald-400);
  color: var(--emerald-700);
}
```

### Cards

```css
/* Base Card */
.card {
  background: white;
  border-radius: 1rem;
  box-shadow: 0 2px 15px -3px rgba(0, 0, 0, 0.07),
              0 10px 20px -2px rgba(0, 0, 0, 0.04);
  border: 1px solid var(--sage-100);
  padding: 1.5rem;
  transition: all 0.2s ease;
}

.card:hover {
  box-shadow: 0 4px 25px -5px rgba(0, 0, 0, 0.1),
              0 20px 25px -5px rgba(0, 0, 0, 0.05);
  transform: translateY(-2px);
}

/* Interactive Card */
.card-interactive {
  cursor: pointer;
  position: relative;
  overflow: hidden;
}

.card-interactive::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: linear-gradient(90deg, var(--emerald-500), var(--gold-500));
  transform: scaleX(0);
  transition: transform 0.3s ease;
}

.card-interactive:hover::before {
  transform: scaleX(1);
}
```

### Form Elements

```css
/* Input Fields */
.input-field {
  width: 100%;
  padding: 0.75rem 1rem;
  border: 2px solid var(--sage-200);
  border-radius: 0.75rem;
  font-size: var(--text-base);
  transition: all 0.2s ease;
  background: white;
}

.input-field:focus {
  outline: none;
  border-color: var(--emerald-500);
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.1);
}

.input-field:invalid {
  border-color: var(--error-500);
}

/* Select Fields */
.select-field {
  width: 100%;
  padding: 0.75rem 1rem;
  border: 2px solid var(--sage-200);
  border-radius: 0.75rem;
  font-size: var(--text-base);
  background: white url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3E%3Cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3E%3C/svg%3E") no-repeat right 0.75rem center;
  background-size: 1.25rem;
  appearance: none;
  transition: all 0.2s ease;
}

/* Label Styling */
.label {
  display: block;
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--sage-700);
  margin-bottom: 0.5rem;
}

/* Error Styling */
.error-message {
  font-size: var(--text-sm);
  color: var(--error-600);
  margin-top: 0.25rem;
}
```

## Layout System

### Grid System

```css
/* Container Sizes */
.container {
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  padding: 0 1rem;
}

@media (min-width: 640px) {
  .container { padding: 0 1.5rem; }
}

@media (min-width: 1024px) {
  .container { padding: 0 2rem; }
}

/* Grid Layouts */
.grid {
  display: grid;
  gap: 1rem;
}

.grid-cols-1 { grid-template-columns: repeat(1, 1fr); }
.grid-cols-2 { grid-template-columns: repeat(2, 1fr); }
.grid-cols-3 { grid-template-columns: repeat(3, 1fr); }

/* Responsive Grid */
@media (min-width: 768px) {
  .md\:grid-cols-2 { grid-template-columns: repeat(2, 1fr); }
  .md\:grid-cols-3 { grid-template-columns: repeat(3, 1fr); }
}

/* Flexbox Utilities */
.flex {
  display: flex;
}

.flex-col {
  flex-direction: column;
}

.items-center {
  align-items: center;
}

.justify-between {
  justify-content: space-between;
}

.space-y-4 > * + * {
  margin-top: 1rem;
}

.space-x-4 > * + * {
  margin-left: 1rem;
}
```

### Spacing System

```css
/* Spacing Scale - Based on 0.25rem (4px) increments */
:root {
  --space-1: 0.25rem;    /* 4px */
  --space-2: 0.5rem;     /* 8px */
  --space-3: 0.75rem;    /* 12px */
  --space-4: 1rem;       /* 16px */
  --space-5: 1.25rem;    /* 20px */
  --space-6: 1.5rem;     /* 24px */
  --space-8: 2rem;       /* 32px */
  --space-10: 2.5rem;    /* 40px */
  --space-12: 3rem;      /* 48px */
  --space-16: 4rem;      /* 64px */
  --space-20: 5rem;      /* 80px */
  --space-24: 6rem;      /* 96px */
}
```

## Islamic Design Elements

### Geometric Patterns

```css
/* Subtle Islamic Pattern Background */
.islamic-pattern {
  background-image: 
    radial-gradient(circle at 25% 25%, rgba(16, 185, 129, 0.05) 0%, transparent 50%),
    radial-gradient(circle at 75% 75%, rgba(245, 158, 11, 0.05) 0%, transparent 50%);
  background-size: 60px 60px;
  background-position: 0 0, 30px 30px;
}

/* Decorative Divider */
.islamic-divider {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 2rem 0;
}

.islamic-divider::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  width: 100%;
  height: 1px;
  background: linear-gradient(
    90deg, 
    transparent, 
    var(--emerald-200), 
    var(--gold-200), 
    var(--emerald-200), 
    transparent
  );
}

.islamic-divider-text {
  background: white;
  padding: 0 1rem;
  color: var(--emerald-600);
  font-weight: 500;
  position: relative;
  z-index: 10;
}
```

### Arabic Typography Integration

```css
/* Arabic Text Styling */
.arabic-text {
  font-family: 'Amiri', serif;
  direction: rtl;
  text-align: right;
  line-height: 1.8;
  font-size: 1.1em;
}

/* Quranic Verse Styling */
.verse {
  font-family: 'Amiri', serif;
  direction: rtl;
  text-align: center;
  font-size: 1.2rem;
  color: var(--emerald-700);
  font-style: italic;
  margin: 2rem 0;
  padding: 1rem;
  border-right: 3px solid var(--gold-400);
  background: var(--emerald-50);
  border-radius: 0 0.5rem 0.5rem 0;
}

/* Bismillah Styling */
.bismillah {
  font-family: 'Amiri', serif;
  direction: rtl;
  text-align: center;
  font-size: 1.5rem;
  color: var(--emerald-600);
  margin-bottom: 2rem;
}
```

## Iconography

### Icon Guidelines

```css
/* Icon Sizing System */
.icon-xs { width: 1rem; height: 1rem; }     /* 16px */
.icon-sm { width: 1.25rem; height: 1.25rem; } /* 20px */
.icon-md { width: 1.5rem; height: 1.5rem; }   /* 24px */
.icon-lg { width: 2rem; height: 2rem; }       /* 32px */
.icon-xl { width: 2.5rem; height: 2.5rem; }   /* 40px */

/* Icon Color Classes */
.icon-primary { color: var(--emerald-600); }
.icon-secondary { color: var(--sage-500); }
.icon-accent { color: var(--gold-500); }
.icon-success { color: var(--success-500); }
.icon-warning { color: var(--warning-500); }
.icon-error { color: var(--error-500); }
```

### Recommended Icons (Lucide React)

```typescript
// Islamic/Cultural Icons
import { 
  Leaf,        // Shajrah (Tree) - Brand symbol
  Heart,       // Love, matrimony
  Users,       // Community
  Shield,      // Trust, protection
  Star,        // Guidance, excellence
  Moon,        // Islamic symbol
  BookOpen,    // Knowledge, Quran
  Home,        // Family
  MapPin,      // Location
  Clock,       // Time, prayer times
  CheckCircle, // Success, completion
  User,        // Profile
  Settings,    // Preferences
  Eye,         // Visibility
  EyeOff,      // Privacy
  Lock,        // Security
  Key,         // Access
  Mail,        // Communication
  Calendar,    // Events, dates
  Search,      // Discovery
  Filter,      // Preferences
  ArrowRight,  // Navigation
  ChevronDown, // Dropdowns
  X,           // Close, decline
  Check,       // Accept, success
  AlertCircle, // Warnings
  Info,        // Information
  Plus,        // Add, create
  Edit,        // Modify
  Trash2,      // Delete
  Download,    // Export
  Upload,      // Import
  Refresh,     // Update
  LogOut,      // Sign out
  Menu,        // Navigation
  MoreVertical // Options
} from 'lucide-react';
```

## Animation & Interactions

### Micro-Interactions

```css
/* Hover Animations */
.animate-float {
  animation: float 3s ease-in-out infinite;
}

@keyframes float {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-10px); }
}

/* Fade In Animation */
.animate-fade-in {
  animation: fadeIn 0.5s ease-in-out;
}

@keyframes fadeIn {
  0% { opacity: 0; }
  100% { opacity: 1; }
}

/* Slide Up Animation */
.animate-slide-up {
  animation: slideUp 0.3s ease-out;
}

@keyframes slideUp {
  0% { 
    transform: translateY(20px); 
    opacity: 0; 
  }
  100% { 
    transform: translateY(0); 
    opacity: 1; 
  }
}

/* Pulse Animation for Loading */
.animate-pulse-gentle {
  animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

/* Button Press Effect */
.btn-press {
  transition: transform 0.1s ease;
}

.btn-press:active {
  transform: scale(0.98);
}
```

### Loading States

```css
/* Skeleton Loading */
.skeleton {
  background: linear-gradient(
    90deg,
    var(--sage-100) 25%,
    var(--sage-50) 50%,
    var(--sage-100) 75%
  );
  background-size: 200% 100%;
  animation: skeleton-loading 1.5s infinite;
}

@keyframes skeleton-loading {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

/* Spinner */
.spinner {
  width: 1.5rem;
  height: 1.5rem;
  border: 2px solid var(--sage-200);
  border-top: 2px solid var(--emerald-600);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
```

## Responsive Design

### Breakpoint System

```css
/* Mobile First Breakpoints */
:root {
  --breakpoint-sm: 640px;   /* Small devices */
  --breakpoint-md: 768px;   /* Tablets */
  --breakpoint-lg: 1024px;  /* Laptops */
  --breakpoint-xl: 1280px;  /* Desktops */
  --breakpoint-2xl: 1536px; /* Large screens */
}

/* Media Query Mixins (for preprocessors) */
@media (min-width: 640px) { /* sm */ }
@media (min-width: 768px) { /* md */ }
@media (min-width: 1024px) { /* lg */ }
@media (min-width: 1280px) { /* xl */ }
```

### Mobile-First Considerations

```css
/* Touch-Friendly Interactive Elements */
.touch-target {
  min-height: 44px; /* Apple's recommended minimum */
  min-width: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Mobile Navigation */
.mobile-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: white;
  border-top: 1px solid var(--sage-200);
  z-index: 50;
}

/* Mobile Form Optimization */
@media (max-width: 767px) {
  .input-field {
    font-size: 16px; /* Prevent zoom on iOS */
  }
}
```

## Accessibility Guidelines

### Focus Management

```css
/* Focus Visible for Keyboard Navigation */
.focus-visible:focus {
  outline: 2px solid var(--emerald-500);
  outline-offset: 2px;
}

/* Skip to Content Link */
.skip-link {
  position: absolute;
  top: -40px;
  left: 6px;
  background: var(--emerald-600);
  color: white;
  padding: 8px;
  border-radius: 4px;
  text-decoration: none;
  z-index: 100;
  transition: top 0.3s;
}

.skip-link:focus {
  top: 6px;
}
```

### Color Contrast

```css
/* WCAG AA Compliant Color Combinations */
.text-high-contrast {
  color: var(--sage-900); /* 9.5:1 ratio on white */
}

.text-medium-contrast {
  color: var(--sage-700); /* 7:1 ratio on white */
}

.text-minimum-contrast {
  color: var(--sage-600); /* 4.5:1 ratio on white */
}

/* Error States with High Contrast */
.error-text {
  color: var(--error-600); /* 4.8:1 ratio on white */
}
```

### Screen Reader Support

```css
/* Visually Hidden but Available to Screen Readers */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* Not for Screen Readers */
.aria-hidden {
  aria-hidden: true;
}
```

## Design Tokens Usage

### Implementation in React Components

```typescript
// Design token constants
export const tokens = {
  colors: {
    primary: {
      50: '#ecfdf5',
      500: '#10b981',
      600: '#059669',
      700: '#047857'
    },
    semantic: {
      success: '#22c55e',
      warning: '#f59e0b',
      error: '#ef4444',
      info: '#3b82f6'
    }
  },
  spacing: {
    xs: '0.25rem',
    sm: '0.5rem',
    md: '1rem',
    lg: '1.5rem',
    xl: '2rem'
  },
  typography: {
    sizes: {
      xs: '0.75rem',
      sm: '0.875rem',
      base: '1rem',
      lg: '1.125rem',
      xl: '1.25rem',
      '2xl': '1.5rem'
    }
  }
} as const;
```

### Component Examples

```typescript
// Button Component
interface ButtonProps {
  variant: 'primary' | 'secondary' | 'outline';
  size: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

const Button: React.FC<ButtonProps> = ({ variant, size, children }) => {
  const baseClasses = 'font-medium rounded-xl transition-all duration-200';
  const variantClasses = {
    primary: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    secondary: 'bg-white hover:bg-emerald-50 text-emerald-600 border-2 border-emerald-600',
    outline: 'bg-transparent hover:bg-emerald-50 text-emerald-600 border border-emerald-300'
  };
  const sizeClasses = {
    sm: 'px-3 py-2 text-sm',
    md: 'px-4 py-3 text-base',
    lg: 'px-6 py-4 text-lg'
  };
  
  return (
    <button className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]}`}>
      {children}
    </button>
  );
};
```

This completes the comprehensive UI/UX Guidelines documentation for the Shajrah Match project, providing developers with all the necessary information to maintain consistent, accessible, and Islamic-appropriate design throughout the application.
