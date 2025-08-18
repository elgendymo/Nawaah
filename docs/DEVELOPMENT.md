# Development Guide 💻

> **Complete guide for setting up and contributing to Nawaah Platform with Enhanced Modular Database Architecture**

## 🚀 **Quick Setup**

### **Prerequisites**
- Node.js 22.x or higher
- npm 10.x or higher
- Git
- VS Code or IntelliJ IDEA (recommended)

### **One-Command Setup**
```bash
git clone <repository-url>
cd nawaah-platform
chmod +x scripts/setup-dev.sh
./scripts/setup-dev.sh
```

This automated script will:
- Install all dependencies
- Set up environment files
- Initialize SQLite database with auto-seeding
- Start development servers with hot reload

## 🏗️ **Enhanced Project Architecture**

### **Frontend (Next.js 15) with Modular Database**
```
frontend/
├── app/                    # App Router (Next.js 13+)
│   ├── layout.tsx         # Root layout with Vercel Analytics
│   ├── page.tsx           # Enhanced homepage with auth logic
���   ├── dashboard/         # Protected dashboard area
│   └── profile/           # Profile management
│       ├── setup/         # Initial profile creation
│       └── complete/      # Profile completion
├── components/            # Reusable React components
│   ├── AuthForm.tsx       # Enhanced authentication forms
│   ├── Header.tsx         # Navigation header
│   └── Hero.tsx           # Landing page hero
├── lib/                   # Utilities and services
│   ├── api.ts            # API client with auto-refresh
│   └── server/           # Server-side utilities
│       ├── database/     # 🆕 Modular database layer
│       │   ├── index.ts          # Clean API exports
│       │   ├── types.ts          # TypeScript interfaces
│       │   ├── base.ts           # Shared functionality
│       │   ├── development.ts    # SQLite implementation
│       │   ├── production.ts     # Supabase implementation
│       │   └── factory.ts        # Environment detection
│       ├── middleware.ts # Security middleware
│       └── envConfig.ts  # Environment configuration
├── pages/api/            # Enhanced API routes
│   ├── auth/             # Authentication endpoints
│   │   ├── verify-code.ts    # 🆕 Enhanced with resumption
│   │   ├── register.ts       # 🆕 Supports incomplete profiles
│   │   ├── refresh.ts        # 🆕 Includes profile status
│   │   └── login.ts          # Simple email-based login
│   ├── profile/          # Profile management
│   └── community/        # Community operations
└── types/                # TypeScript definitions
```

### **🗄️ Enhanced Database Layer**

The new modular database architecture automatically adapts to your environment:

#### **Development Environment**
- **Database**: SQLite with better-sqlite3
- **Location**: `./data/identifier.sqlite`
- **Benefits**: Zero configuration, instant setup, fast queries
- **Auto-seeding**: Test data automatically created

#### **Production Environment**
- **Database**: PostgreSQL via Supabase
- **Features**: Real-time, authentication, automatic backups
- **Benefits**: Scalable, managed, global distribution

#### **Unified Interface**
```typescript
// Same code works in both environments
import { db } from '@/lib/server/database';

const { data: user, error } = await db.getUserByEmail(email);
const { data: profile, error } = await db.getProfileByUserId(userId);
```

## 🛠️ **Development Workflow**

### **1. Database Development**

#### **Automatic Environment Detection**
```bash
# Development (uses SQLite automatically)
npm run dev

# Force Supabase in development
FORCE_SUPABASE=true npm run dev

# Force SQLite in production
FORCE_SQLITE=true npm run build
```

#### **Database Operations**
```typescript
// All operations use the same interface
import { db } from '@/lib/server/database';

// Create new user
const { data: user, error } = await db.createUser(email, communityPoolId);

// Get profile with completion status
const { data: profile, error } = await db.getProfileByUserId(userId);

// Enhanced access code verification with resumption
const { data: code, error } = await db.getAccessCode(accessCode);
if (code?.isUsed) {
  const { data: users } = await db.getUsersByAccessCode(accessCode);
  // Check for incomplete profiles...
}
```

### **2. Enhanced Authentication Development**

#### **Access Code Resumption Logic**
The system now supports users resuming incomplete profiles:

```typescript
// In verify-code.ts
if (accessCode.isUsed) {
  const users = await db.getUsersByAccessCode(accessCode);
  const incompleteUser = users.find(user => {
    const profile = await db.getProfileByUserId(user.id);
    return !profile || !isProfileComplete(profile);
  });
  
  if (incompleteUser) {
    return { valid: true, resumeIncomplete: true };
  }
}
```

#### **Token Refresh with Profile Status**
```typescript
// Enhanced refresh endpoint includes profile status
{
  success: true,
  message: 'Token refreshed successfully',
  profileStatus: {
    hasProfile: boolean,
    isComplete: boolean
  }
}
```

### **3. Frontend Development**

#### **Enhanced Authentication Flow**
```typescript
// Homepage with improved error handling
useEffect(() => {
  const checkAuth = async () => {
    try {
      const isAuth = await apiClient.isAuthenticated();
      if (isAuth) {
        const profileStatus = await apiClient.getProfileStatus();
        // Enhanced routing logic
        if (!profileStatus.hasProfile) {
          router.push('/profile/setup');
        } else if (!profileStatus.isComplete) {
          router.push('/profile/complete');
        } else {
          router.push('/dashboard');
        }
      }
    } catch (error) {
      // Enhanced error handling for edge cases
      if (error.message.includes('profile') || error.message.includes('incomplete')) {
        const isAuth = await apiClient.isAuthenticated();
        if (isAuth) {
          router.push('/profile/setup');
          return;
        }
      }
      
      await apiClient.logout();
      setAuthError('Authentication session expired. Please sign in again.');
    }
  };

  checkAuth();
}, [router]);
```

## 🧪 **Testing with New Architecture**

### **Database Testing**
```typescript
// Tests automatically use SQLite
describe('Database Operations', () => {
  beforeEach(() => {
    // Each test gets a fresh SQLite instance
    const testDb = createTestDatabaseClient();
  });

  it('supports incomplete profile resumption', async () => {
    const { data: code } = await db.getAccessCode('TEST123');
    expect(code.isUsed).toBe(true);
    
    const { data: users } = await db.getUsersByAccessCode('TEST123');
    expect(users).toHaveLength(1);
    
    const { data: profile } = await db.getProfileByUserId(users[0].id);
    expect(profile.isComplete).toBe(false);
  });
});
```

### **Enhanced API Testing**
```typescript
// Updated test mocks for new database structure
jest.mock('@/lib/server/database', () => ({
  db: {
    getAccessCode: jest.fn(),
    getUsersByAccessCode: jest.fn(),
    getProfileByUserId: jest.fn(),
    claimAccessCode: jest.fn(),
    createUser: jest.fn(),
    // ... other methods
  },
  isDatabaseConfigured: jest.fn(() => true),
}));
```

## 🎨 **Matches Dashboard Development**

### **Component Architecture**

The matches dashboard follows a modular, scalable architecture with separation of concerns:

```
components/
├── matches/                    # 🆕 Matches dashboard module
│   ├── index.ts               # Clean exports
│   ├── MatchesDashboard.tsx   # Main orchestrator
│   ├── MatchesHeader.tsx      # Welcome & guidance
│   ├── MatchesEmpty.tsx       # Empty state handling
│   └── TopMatchHighlight.tsx  # Premium match display
└── MatchCard.tsx              # Enhanced with variants
```

### **Islamic Design Implementation**

#### **Name Privacy Protection**
```typescript
// Implements Islamic modesty principles
const formatName = (firstName: string, lastName?: string) => {
  if (!lastName) return firstName;
  return `${firstName} ${lastName.charAt(0)}.`;
};

// Example: "Mohamed ElHassan" → "Mohamed E."
```

#### **Islamic Greetings System**
```typescript
const getWelcomeMessage = (firstName: string) => {
  const messages = [
    `Assalamu Alaikum ${firstName}! 🌟`,
    `Welcome back, ${firstName}! ✨`,
    `May Allah bless your search, ${firstName}! 🤲`,
    `Peace be upon you, ${firstName}! 🌙`
  ];
  
  // Consistent but varied messaging based on name
  const messageIndex = firstName.length % messages.length;
  return messages[messageIndex];
};
```

#### **Encouraging Empty States**
```typescript
const encouragingMessages = [
  "Your perfect match is being prepared by Allah's divine timing",
  "Great things take time, and your match will be worth the wait",
  "Allah knows what's best for you, trust in His plan",
  "Your soulmate is out there, and this journey will lead you to them"
];
```

### **Component Props & Usage**

#### **MatchesDashboard Props**
```typescript
interface MatchesDashboardProps {
  matches: Match[];
  onDecision: (matchId: string, decision: DecisionType, notes?: string) => void;
  canShowInterest: boolean;
  isLoading?: boolean;
  userFirstName?: string;
}
```

#### **MatchCard Variants**
```typescript
// Default variant for main matches (full details)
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

### **Animation System**

#### **Staggered Card Reveals**
```typescript
// Cards appear with progressive delays
const [animateCards, setAnimateCards] = useState(false);

useEffect(() => {
  const timer = setTimeout(() => setAnimateCards(true), 100);
  return () => clearTimeout(timer);
}, []);

// CSS classes for smooth transitions
const cardClasses = `transition-all duration-700 ${
  animateCards 
    ? 'opacity-100 translate-y-0' 
    : 'opacity-0 translate-y-4'
}`;
```

#### **Performance-Optimized Animations**
```css
/* Prefer transforms over position changes */
.animate-card-reveal {
  opacity: 0;
  transform: translateY(1rem);
  transition: all 0.7s ease;
}

.animate-card-reveal.visible {
  opacity: 1;
  transform: translateY(0);
}
```

### **Accessibility Implementation**

#### **Keyboard Navigation**
- All decision buttons are keyboard accessible
- Tab order follows logical flow
- Focus indicators clearly visible
- ARIA labels for complex interactions

#### **Screen Reader Support**
```typescript
// Semantic markup for compatibility scores
<div 
  className="compatibility-score"
  aria-label={`${compatibilityPercentage}% compatibility match`}
>
  <Star className="h-4 w-4" aria-hidden="true" />
  <span>{compatibilityPercentage}%</span>
</div>
```

#### **Color Contrast Compliance**
- All text meets WCAG 2.1 AA standards (4.5:1 ratio)
- Interactive elements meet 3:1 ratio minimum
- Color is never the only way to convey information

### **State Management Patterns**

#### **Decision Flow**
```typescript
const handleDecision = async (matchId: string, decision: DecisionType, notes?: string) => {
  setIsSubmitting(true);
  try {
    await onDecision(matchId, decision, notes);
    setShowDecisionForm(false);
    // Success feedback handled by parent component
  } catch (error) {
    // Error handling delegated to parent
  } finally {
    setIsSubmitting(false);
  }
};
```

#### **Loading States**
```typescript
// Graceful loading with Islamic-themed messaging
if (isLoading) {
  return (
    <div className="min-h-screen islamic-pattern">
      <div className="text-center py-20">
        <Sparkles className="h-12 w-12 text-emerald-500 mx-auto mb-4 animate-float" />
        <h2 className="text-2xl font-semibold text-sage-700 mb-2">
          Finding Your Perfect Matches...
        </h2>
        <p className="text-sage-500">
          Please wait while we prepare your potential connections
        </p>
      </div>
    </div>
  );
}
```

### **Testing Strategy**

#### **Component Testing**
```typescript
// Test Islamic greeting variations
describe('MatchesHeader', () => {
  it('shows consistent greetings based on name', () => {
    const { rerender } = render(
      <MatchesHeader userFirstName="Ahmad" totalMatches={3} canShowInterest={true} />
    );
    const greeting1 = screen.getByText(/Assalamu Alaikum Ahmad/);
    
    rerender(<MatchesHeader userFirstName="Ahmad" totalMatches={3} canShowInterest={true} />);
    const greeting2 = screen.getByText(/Assalamu Alaikum Ahmad/);
    
    expect(greeting1.textContent).toBe(greeting2.textContent);
  });
});
```

#### **Accessibility Testing**
```typescript
// Test keyboard navigation
describe('MatchCard', () => {
  it('supports keyboard navigation', () => {
    render(<MatchCard {...defaultProps} />);
    
    const interestButton = screen.getByRole('button', { name: /Express Interest/i });
    interestButton.focus();
    expect(interestButton).toHaveFocus();
    
    fireEvent.keyDown(interestButton, { key: 'Tab' });
    const maybeButton = screen.getByRole('button', { name: /Maybe Later/i });
    expect(maybeButton).toHaveFocus();
  });
});
```

#### **Visual Regression Testing**
```typescript
// Test responsive breakpoints
describe('MatchesDashboard responsiveness', () => {
  const breakpoints = [320, 768, 1024, 1280];
  
  breakpoints.forEach(width => {
    it(`renders correctly at ${width}px width`, () => {
      cy.viewport(width, 800);
      cy.visit('/matches');
      cy.matchImageSnapshot(`matches-dashboard-${width}px`);
    });
  });
});
```

## 🔧 **Environment Configuration**

### **Development Environment Variables**
```bash
# .env.local (auto-created by setup script)
NODE_ENV=development
JWT_SECRET=your-dev-jwt-secret

# Optional: Force specific database
FORCE_SQLITE=true          # Force SQLite even in production
FORCE_SUPABASE=true        # Force Supabase even in development
DATABASE_PATH=./data/app.sqlite  # Custom SQLite path
```

### **Production Environment Variables**
```bash
# Production (.env.production)
NODE_ENV=production
SUPABASE_URL=your-supabase-url
SUPABASE_SERVICE_ROLE_KEY=your-service-key
SUPABASE_JWT_SECRET=your-jwt-secret

# Optional overrides
FORCE_SQLITE=true          # Use SQLite in production (not recommended)
```

## 🚀 **Running the Application**

### **Development Server**
```bash
# Start with automatic database selection
npm run dev

# Start with specific database
FORCE_SQLITE=true npm run dev
FORCE_SUPABASE=true npm run dev

# Start with custom SQLite path
DATABASE_PATH=./custom/db.sqlite npm run dev
```

### **Production Build**
```bash
# Build for production
npm run build

# Start production server
npm start
```

## 📊 **Database Management**

### **SQLite Development**
```bash
# View database contents
sqlite3 ./data/identifier.sqlite ".tables"
sqlite3 ./data/identifier.sqlite "SELECT * FROM users;"

# Reset database
rm ./data/identifier.sqlite
npm run dev  # Auto-recreates with test data
```

### **Supabase Production**
```bash
# Check connection
npm run test:supabase

# View logs
npx supabase logs
```

## 🔍 **Debugging**

### **Database Debugging**
```typescript
// Enable database logging
const { data, error } = await db.healthCheck();
console.log('Database status:', data);

// Check which database is being used
import { DatabaseFactory } from '@/lib/server/database';
const client = DatabaseFactory.createClient();
console.log('Using:', client.constructor.name);
```

### **Authentication Debugging**
```bash
# Check JWT tokens in browser DevTools
# Application > Cookies > auth_token, refresh_token

# Check API responses
# Network tab > /api/auth/* requests
```

## 🎯 **Common Development Tasks**

### **Adding New Database Methods**
1. Add to `IDatabaseClient` interface in `types.ts`
2. Implement in `BaseDatabaseClient` (if shared)
3. Add SQLite implementation in `development.ts`
4. Add Supabase implementation in `production.ts`
5. Update tests

### **Adding New API Endpoints**
1. Create endpoint in `pages/api/`
2. Apply security middleware pattern
3. Use `db` from centralized import
4. Add tests with mocked database
5. Update documentation

### **Handling Database Schema Changes**
1. Update table creation in `development.ts`
2. Update Supabase schema manually or via migrations
3. Update TypeScript interfaces in `types.ts`
4. Test with both databases

## 📝 **Code Style & Standards**

### **Database Operations**
```typescript
// ✅ Good: Use centralized database import
import { db } from '@/lib/server/database';
const { data, error } = await db.getUserByEmail(email);

// ❌ Bad: Direct database client usage
import { createClient } from '@supabase/supabase-js';
const supabase = createClient(url, key);
```

### **Error Handling**
```typescript
// ✅ Good: Consistent error handling
const { data: user, error } = await db.getUserByEmail(email);
if (error) {
  return res.status(500).json({ error: 'Database error' });
}

// ❌ Bad: Inconsistent error handling
try {
  const user = await someOperation();
} catch (e) {
  // Inconsistent error format
}
```

### **API Response Format**
```typescript
// ✅ Good: Consistent response structure
return res.status(200).json({
  success: true,
  data: result,
  message: 'Operation successful'
});

// ✅ Good: Consistent error structure
return res.status(400).json({
  error: 'validation_error',
  message: 'Invalid input data',
  details: validationErrors
});
```

## 🔄 **Migration Guide**

### **From Old Database Architecture**
The new modular architecture is **fully backward compatible**. All existing API endpoints work unchanged:

1. **No breaking changes**: All database operations use the same interface
2. **Automatic migration**: Import paths updated automatically
3. **Enhanced features**: Access code resumption works immediately
4. **Better testing**: Tests now use consistent SQLite instances

### **Key Improvements**
- ✅ **Environment flexibility**: Automatic database selection
- ✅ **Better developer experience**: Zero-config SQLite for development
- ✅ **Enhanced authentication**: Incomplete profile resumption
- ✅ **Improved error handling**: Graceful fallbacks and recovery
- ✅ **Type safety**: Unified TypeScript interfaces
- ✅ **Easier testing**: Consistent test database setup

## 🛡️ **Security Considerations**

### **Development Security**
- SQLite files are git-ignored
- Test data contains no real PII
- JWT secrets are environment-specific
- Rate limiting active in all environments

### **Production Security**
- Supabase RLS policies enforced
- Service role key required for admin operations
- HTTPS-only cookies in production
- Comprehensive security headers

The enhanced modular architecture maintains all security features while providing better flexibility and developer experience.
