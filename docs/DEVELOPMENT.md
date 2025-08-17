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
