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

### Matches Dashboard Components

#### 1. Match Cards

The match card system provides two variants for displaying potential matches:

```css
/* Match Card - Default Variant */
.match-card-default {
  /* Inherits from .card base styles */
  min-height: 400px;
  position: relative;
}

/* Match Card - Compact Variant */
.match-card-compact {
  /* Inherits from .card base styles */
  background: linear-gradient(135deg, white, var(--sage-50));
  min-height: 250px;
}

/* Top Match Highlight */
.top-match-highlight {
  border: 2px solid var(--gold-200);
  background: linear-gradient(135deg, white, var(--emerald-50), var(--gold-50));
  position: relative;
  overflow: hidden;
}

/* Match Number Badge */
.match-number-badge {
  background: var(--emerald-100);
  color: var(--emerald-600);
  width: 3rem;
  height: 3rem;
  border-radius: 0.75rem;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
}

.match-number-badge.top-match {
  background: linear-gradient(135deg, var(--emerald-500), var(--emerald-600));
  color: white;
  width: 4rem;
  height: 4rem;
  border-radius: 1rem;
  box-shadow: 0 4px 15px -3px rgba(16, 185, 129, 0.3);
}
```

#### 2. Compatibility Score Display

```css
/* Compatibility Score Badge */
.compatibility-score {
  background: linear-gradient(135deg, var(--emerald-500), var(--gold-500));
  color: white;
  padding: 0.5rem 1rem;
  border-radius: 0.75rem;
  box-shadow: 0 2px 10px -2px rgba(16, 185, 129, 0.3);
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.compatibility-score.compact {
  padding: 0.25rem 0.75rem;
  border-radius: 0.5rem;
  font-size: var(--text-sm);
}

/* Star Icon Styling */
.compatibility-star {
  fill: currentColor;
  width: 1rem;
  height: 1rem;
}
```

#### 3. Islamic Design Elements

```css
/* Islamic Geometric Pattern Background */
.islamic-pattern {
  background-image:
    radial-gradient(circle at 25% 25%, rgba(16, 185, 129, 0.05) 0%, transparent 50%),
    radial-gradient(circle at 75% 75%, rgba(245, 158, 11, 0.05) 0%, transparent 50%);
}

/* Islamic Divider */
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
  background: linear-gradient(to right, transparent, var(--emerald-200), transparent);
}

.islamic-divider-text {
  background: white;
  padding: 0 1rem;
  color: var(--emerald-600);
  font-weight: 500;
  position: relative;
  z-index: 10;
}

/* Crown Badge for Top Matches */
.crown-badge {
  background: linear-gradient(135deg, var(--gold-500), var(--gold-600));
  color: white;
  padding: 0.5rem 1.5rem;
  border-radius: 9999px;
  box-shadow: 0 4px 15px -3px rgba(245, 158, 11, 0.3);
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 600;
  font-size: var(--text-sm);
}
```

#### 4. Animation System

```css
/* Card Animation Classes */
.animate-card-reveal {
  opacity: 0;
  transform: translateY(1rem);
  transition: all 0.7s ease;
}

.animate-card-reveal.visible {
  opacity: 1;
  transform: translateY(0);
}

/* Floating Animation */
.animate-float {
  animation: float 3s ease-in-out infinite;
}

@keyframes float {
  0%, 100% { 
    transform: translateY(0px); 
  }
  50% { 
    transform: translateY(-10px); 
  }
}

/* Pulse Animation for Loading States */
.animate-pulse-gentle {
  animation: pulse-gentle 2s ease-in-out infinite;
}

@keyframes pulse-gentle {
  0%, 100% { 
    opacity: 1; 
  }
  50% { 
    opacity: 0.7; 
  }
}
```

#### 5. Name Privacy Display

Names are displayed with privacy protection following Islamic modesty principles:
- First name shown in full
- Last name shows only first letter followed by period
- Example: "Mohamed E." instead of "Mohamed ElHassan"

```css
.name-display {
  font-size: var(--text-xl);
  font-weight: bold;
  color: var(--sage-900);
  line-height: 1.2;
}

.name-display.top-match {
  font-size: var(--text-3xl);
  background: linear-gradient(135deg, var(--sage-900), var(--emerald-800));
  background-clip: text;
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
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
}
```

### Form Elements

```css
/* Input Fields */
.input-field {
  width: 100%;
  padding: 0.75rem 1rem;
  border: 1px solid var(--sage-200);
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

/* Select Fields */
.select-field {
  appearance: none;
  background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6,9 12,15 18,9'%3e%3c/polyline%3e%3c/svg%3e");
  background-repeat: no-repeat;
  background-position: right 0.75rem center;
  background-size: 1rem;
  padding-right: 2.5rem;
}
```

## Islamic UI Patterns

### 1. Greeting Messages

Islamic greetings should be used throughout the interface to create a welcoming, culturally appropriate experience:

```typescript
const greetingMessages = [
  "Assalamu Alaikum {name}! 🌟",
  "Welcome back, {name}! ✨", 
  "May Allah bless your search, {name}! 🤲",
  "Peace be upon you, {name}! 🌙"
];
```

### 2. Encouragement Messaging

Use positive, Islamic-centered messaging for guidance and encouragement:

```typescript
const encouragingMessages = [
  "Your perfect match is being prepared by Allah's divine timing",
  "Great things take time, and your match will be worth the wait",
  "Allah knows what's best for you, trust in His plan", 
  "Your soulmate is out there, and this journey will lead you to them"
];
```

### 3. Islamic Blessings

Include appropriate Islamic blessings and phrases:

- "In Sha Allah" for future hopes
- "Barakallahu feeki/feeka" for blessings
- "May Allah bless your journey" for well-wishes
- Quranic verses for comfort and guidance

## Accessibility Guidelines

### 1. Color Contrast

All color combinations must meet WCAG 2.1 AA standards:
- Normal text: 4.5:1 contrast ratio minimum
- Large text (18pt+): 3:1 contrast ratio minimum
- UI components: 3:1 contrast ratio minimum

### 2. Keyboard Navigation

- All interactive elements must be keyboard accessible
- Focus indicators must be clearly visible
- Tab order should follow logical flow
- Skip links provided for main content areas

### 3. Screen Reader Support

- Semantic HTML structure
- ARIA labels for complex components
- Alternative text for all meaningful images
- Status announcements for dynamic content

## Responsive Design

### Breakpoints

```css
/* Mobile First Approach */
/* xs: 0px and up */
/* sm: 640px and up */
@media (min-width: 640px) { /* Small tablets */ }

/* md: 768px and up */  
@media (min-width: 768px) { /* Large tablets */ }

/* lg: 1024px and up */
@media (min-width: 1024px) { /* Desktop */ }

/* xl: 1280px and up */
@media (min-width: 1280px) { /* Large desktop */ }

/* 2xl: 1536px and up */
@media (min-width: 1536px) { /* Extra large desktop */ }
```

### Layout Patterns

```css
/* Container System */
.container {
  width: 100%;
  margin-left: auto;
  margin-right: auto;
  padding-left: 1rem;
  padding-right: 1rem;
}

@media (min-width: 640px) {
  .container { max-width: 640px; }
}

@media (min-width: 768px) {
  .container { max-width: 768px; }
}

@media (min-width: 1024px) {
  .container { max-width: 1024px; }
}

@media (min-width: 1280px) {
  .container { max-width: 1280px; }
}
```

## Performance Guidelines

### 1. Image Optimization
- Use WebP format when possible
- Implement lazy loading for images
- Provide appropriate alt text
- Use responsive image sizing

### 2. Animation Performance
- Prefer CSS transforms over position changes
- Use `will-change` property sparingly
- Implement `prefers-reduced-motion` media query
- Keep animations under 300ms for micro-interactions

### 3. Code Splitting
- Lazy load route components
- Split large components into smaller chunks
- Use dynamic imports for heavy libraries
- Implement service worker caching

## Component Usage Examples

### Using the Matches Dashboard

```typescript
import { MatchesDashboard } from '@/components/matches';

function MatchesPage({ matches, userProfile }) {
  const handleDecision = async (matchId: string, decision: DecisionType, notes?: string) => {
    // Handle match decision logic
  };

  return (
    <MatchesDashboard
      matches={matches}
      onDecision={handleDecision}
      canShowInterest={userProfile.canShowInterest}
      userFirstName={userProfile.firstName}
      isLoading={false}
    />
  );
}
```

### Customizing Match Cards

```typescript
// Default variant for main matches
<MatchCard
  match={match}
  onDecision={handleDecision}
  canShowInterest={true}
  matchNumber={1}
  variant="default"
/>

// Compact variant for secondary matches
<MatchCard
  match={match}
  onDecision={handleDecision}
  canShowInterest={true}
  matchNumber={2}
  variant="compact"
/>
```

This comprehensive guide ensures all developers can implement the Islamic-centered design system consistently across the Shajrah Match platform.
