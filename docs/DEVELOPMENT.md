# Development Guide 💻

> **Complete guide for setting up and contributing to Nawaah Platform**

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
- Initialize SQLite database
- Start development servers

## 📁 **Project Architecture**

### **Frontend (Next.js 15)**
```
frontend/
├── app/                    # App Router (Next.js 13+)
│   ├── layout.tsx         # Root layout with Vercel Analytics
│   ├── page.tsx           # Home page
│   └── (routes)/          # Route groups
├── components/            # Reusable React components
│   ├── AuthForm.tsx       # Authentication forms
│   ├── Header.tsx         # Navigation header
│   └── MatchCard.tsx      # Profile cards
├── lib/                   # Utilities and clients
│   ├── api.ts            # API client with error handling
│   ├── server/           # Server-side utilities
│   └── supabase.ts       # Database client
├── pages/api/            # API routes (Vercel Functions)
│   ├── auth/             # Authentication endpoints
│   └── profile/          # Profile management
└── types/                # TypeScript definitions
```

### **Database Layer**
- **Development**: SQLite (`data/identifier.sqlite`)
- **Production**: Supabase PostgreSQL
- **Abstraction**: Unified database client in `lib/server/database.ts`

## 🛠️ **Development Workflow**

### **Starting Development**
```bash
# Start all services
npm run dev

# Individual services
npm run dev:frontend    # Next.js dev server (port 3000)
npm run dev:backend     # Express server (port 3001)

# Database operations
npm run db:reset        # Reset local database
npm run db:seed         # Seed with test data
```

### **Code Quality**
```bash
# Type checking
npm run type-check      # Check TypeScript errors
npm run lint           # ESLint + Prettier
npm run lint:fix       # Auto-fix linting issues

# Testing
npm run test           # Run all tests
npm run test:watch     # Watch mode
npm run test:coverage  # Coverage report

# Security
npm run security:scan  # Security audit
npm audit             # npm vulnerability check
```

## 🗄️ **Database Development**

### **SQLite (Local Development)**
- **Location**: `data/identifier.sqlite`
- **GUI Tools**: DB Browser for SQLite, TablePlus
- **CLI Access**: `sqlite3 data/identifier.sqlite`

### **Test Data**
```javascript
// Pre-seeded access codes
const testCodes = [
  'DEV123',     // General development
  'TEST456',    // Testing purposes
  'LOCAL789',   // Local testing
  'WELCOME001', // Welcome series
  'LIS2024'     // London Islamic Society
];
```

### **Database Schema**
```sql
-- Main tables
users                 -- User accounts
access_codes         -- Community invitation codes
community_pools      -- Location-based groups
profiles            -- Extended user information

-- Relationships
users.community_pool_id → community_pools.id
profiles.user_id → users.id
access_codes.community_pool_id → community_pools.id
```

## 🧪 **Testing Strategy**

### **Test Types**
- **Unit Tests**: Individual functions and components
- **Integration Tests**: API endpoints and database operations
- **Security Tests**: Authentication and authorization
- **E2E Tests**: Complete user workflows

### **Test Access Codes**
```bash
# Use these codes for testing registration
echo "DEV123" | pbcopy    # Copy to clipboard
echo "TEST456" | pbcopy   # Alternative test code
```

### **Testing Commands**
```bash
# Frontend tests
cd frontend && npm test

# Backend tests  
cd backend && npm test

# Security tests
npm run test:security

# API testing
cd tests && npm run test:api
```

## 🔐 **Authentication Development**

### **JWT Token Flow**
1. User enters access code → `/api/auth/verify-code`
2. Registration/Login → JWT tokens in httpOnly cookies
3. Protected routes → Middleware validates tokens
4. Token refresh → Automatic renewal system

### **Local Authentication**
```javascript
// Test authentication locally
const response = await fetch('/api/auth/verify-code', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ accessCode: 'DEV123' })
});
```

## 🎨 **Frontend Development**

### **Component Development**
```bash
# Component structure
components/
├── AuthForm.tsx        # Form validation with react-hook-form
├── Header.tsx          # Navigation with authentication state
├── MatchCard.tsx       # Profile display with Framer Motion
└── shared/             # Reusable UI components
```

### **Styling Guidelines**
- **Framework**: Tailwind CSS
- **Icons**: Lucide React
- **Animations**: Framer Motion
- **Responsive**: Mobile-first design

### **State Management**
- **Local State**: React hooks (useState, useReducer)
- **Server State**: Custom API client with caching
- **Authentication**: Context-based auth provider

## ⚡ **API Development**

### **Next.js API Routes**
```typescript
// pages/api/auth/verify-code.ts
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  // Security middleware
  securityHeadersMiddleware(req, res);
  corsMiddleware(req, res);
  rateLimitMiddleware(req, res);
  
  // Business logic
  const { accessCode } = req.body;
  const result = await db.verifyAccessCode(accessCode);
  
  res.status(200).json(result);
}
```

### **Error Handling**
```typescript
// Standardized error responses
{
  error: "Error message",
  code: "ERROR_CODE",
  timestamp: "2025-01-15T10:00:00Z"
}
```

## 🔒 **Security Development**

### **Security Headers**
```typescript
// Auto-applied to all API routes
res.setHeader('X-Content-Type-Options', 'nosniff');
res.setHeader('X-Frame-Options', 'DENY');
res.setHeader('X-XSS-Protection', '1; mode=block');
```

### **Rate Limiting**
```typescript
// Different limits per endpoint
authRateLimit: 10 requests/15min
profileRateLimit: 100 requests/15min
generalRateLimit: 1000 requests/15min
```

## 📱 **Mobile Development**

### **Responsive Design**
```css
/* Tailwind breakpoints */
sm: '640px'   /* Small devices */
md: '768px'   /* Tablets */
lg: '1024px'  /* Laptops */
xl: '1280px'  /* Desktops */
```

### **Touch Interactions**
- Optimized button sizes (minimum 44px)
- Gesture-friendly navigation
- iOS/Android specific considerations

## 🐛 **Debugging**

### **Development Tools**
```bash
# Enable debug mode
DEBUG=nawaah:* npm run dev

# Database debugging
node scripts/examine-sqlite-db.js

# API debugging
curl -X POST http://localhost:3000/api/auth/verify-code \
  -H "Content-Type: application/json" \
  -d '{"accessCode":"DEV123"}'
```

### **Common Issues**
1. **Hydration Errors**: Check `suppressHydrationWarning` props
2. **Database Connection**: Verify SQLite file permissions
3. **API Errors**: Check Next.js API route logs
4. **Authentication**: Verify JWT_SECRET in environment

## 📋 **Code Style Guidelines**

### **TypeScript**
- Strict mode enabled
- Explicit return types for functions
- Interface over type aliases
- Proper error handling with typed errors

### **React**
- Function components with hooks
- Props interfaces for all components
- Proper key props for lists
- Error boundaries for error handling

### **File Naming**
- Components: `PascalCase.tsx`
- Utilities: `camelCase.ts`
- Constants: `UPPER_SNAKE_CASE.ts`
- Tests: `component.test.tsx`

## 🚀 **Performance Optimization**

### **Next.js Optimizations**
- Image optimization with `next/image`
- Font optimization with `next/font`
- Bundle analysis with `@next/bundle-analyzer`
- Code splitting with dynamic imports

### **Database Optimizations**
- Connection pooling
- Query optimization
- Index usage
- Prepared statements

---

**Ready to contribute?** Check our [Contributing Guidelines](../CONTRIBUTING.md) and [Code of Conduct](../CODE_OF_CONDUCT.md).
