The modular database architecture we've implemented provides a solid foundation for this future evolution, as each service can easily adopt its own specialized database while maintaining the same interface patterns.
        PWA[Progressive Web App]
    end
    
    subgraph "API Layer"
        NextAPI[Next.js API Routes]
        Auth[Authentication Middleware]
        Security[Security Middleware]
        RateLimit[Rate Limiting]
    end
    
    subgraph "Database Layer"
        Factory[Database Factory]
        Dev[SQLite Client]
        Prod[Supabase Client]
        Types[Unified Types]
    end
    
    subgraph "Business Logic Layer"
        AuthService[Authentication Service]
        ProfileService[Profile Service]
        AccessCodeService[Access Code Service]
        CommunityService[Community Service]
    end
    
    subgraph "Data Storage"
        SQLite[(SQLite Database)]
        Supabase[(Supabase PostgreSQL)]
    end
    
    subgraph "External Services"
        JWT[JWT Token Service]
        Logger[Secure Logging]
        Analytics[Vercel Analytics]
    end
    
    UI --> NextAPI
    Mobile --> NextAPI
    PWA --> NextAPI
    NextAPI --> Auth
    Auth --> Security
    Security --> RateLimit
    RateLimit --> AuthService
    RateLimit --> ProfileService
    RateLimit --> AccessCodeService
    RateLimit --> CommunityService
    
    AuthService --> Factory
    ProfileService --> Factory
    AccessCodeService --> Factory
    CommunityService --> Factory
    
    Factory --> Dev
    Factory --> Prod
    Dev --> Types
    Prod --> Types
    
    Dev --> SQLite
    Prod --> Supabase
    
    Auth --> JWT
    NextAPI --> Logger
    UI --> Analytics
```

## Enhanced Database Architecture

### 🏗️ Modular Database System

The new architecture implements a **factory pattern** for database operations:

```typescript
// Auto-selecting database implementation
frontend/lib/server/database/
├── index.ts          # Clean API exports
├── types.ts          # Unified TypeScript interfaces
├── base.ts           # Shared functionality
├── development.ts    # SQLite implementation
├── production.ts     # Supabase implementation
└── factory.ts        # Environment detection & selection
```

### 🔄 Environment-Based Database Selection

```mermaid
graph LR
    Request[API Request] --> Factory[Database Factory]
    Factory --> EnvCheck{Environment Check}
    
    EnvCheck -->|Development| SQLite[SQLite Client]
    EnvCheck -->|Production| Supabase[Supabase Client]
    EnvCheck -->|FORCE_SQLITE=true| SQLite
    EnvCheck -->|FORCE_SUPABASE=true| Supabase
    
    SQLite --> Interface[Unified Interface]
    Supabase --> Interface
    Interface --> Response[Consistent Response]
```

### 🎯 Unified Database Interface

All database operations use a consistent interface regardless of the underlying technology:

```typescript
interface IDatabaseClient {
  // Authentication operations
  getAccessCode(code: string): Promise<DatabaseResult<AccessCodeData>>;
  claimAccessCode(code: string): Promise<DatabaseResult<AccessCodeData>>;
  getUserByEmail(email: string): Promise<DatabaseResult<UserData>>;
  createUser(email: string, poolId: number): Promise<DatabaseResult<UserData>>;
  
  // Profile operations
  getProfileByUserId(userId: string): Promise<DatabaseResult<ProfileData>>;
  upsertProfilePhase1(userId: string, data: any): Promise<DatabaseResult<ProfileData>>;
  upsertProfilePhase2(userId: string, data: any): Promise<DatabaseResult<ProfileData>>;
  
  // Enhanced operations for incomplete profile resumption
  getUsersByAccessCode(code: string): Promise<DatabaseResult<UserData[]>>;
  getUsersByCommunityPool(poolId: number): Promise<DatabaseResult<UserData[]>>;
}
```

## Enhanced Authentication Architecture

### 🔐 Multi-Layer Authentication System

```mermaid
sequenceDiagram
    participant C as Client
    participant M as Middleware
    participant A as Auth Service
    participant DB as Database
    participant J as JWT Service
    
    C->>M: API Request
    M->>M: Security Headers
    M->>M: CORS Check
    M->>M: Rate Limiting
    M->>A: Authenticate
    A->>J: Verify JWT
    J-->>A: Token Valid/Invalid
    
    alt Token Valid
        A->>DB: Get User Data
        DB-->>A: User Info
        A-->>M: Authenticated
        M->>C: Process Request
    else Token Invalid/Expired
        A->>J: Check Refresh Token
        alt Refresh Valid
            J->>J: Generate New Access Token
            J-->>A: New Token
            A-->>M: Authenticated + New Token
            M->>C: Process Request + Set Cookie
        else Refresh Invalid
            A-->>M: Unauthorized
            M->>C: 401 + Clear Cookies
        end
    end
```

### 🔄 Enhanced Access Code Flow

The system now supports **incomplete profile resumption**:

```mermaid
flowchart TD
    Start[User Enters Access Code] --> Verify[Verify Access Code]
    Verify --> Used{Code Used?}
    
    Used -->|No| Valid[Return Valid]
    Used -->|Yes| CheckUsers[Get Users by Access Code]
    
    CheckUsers --> CheckProfiles[Check Profile Completion]
    CheckProfiles --> HasIncomplete{Has Incomplete Profile?}
    
    HasIncomplete -->|Yes| Resume[Allow Resumption]
    HasIncomplete -->|No| Error[Return Error]
    
    Valid --> Register[Register New User]
    Resume --> ExistingUser[Use Existing User]
    
    Register --> SetTokens[Set JWT Tokens]
    ExistingUser --> SetTokens
    
    SetTokens --> ProfileSetup[Redirect to Profile Setup]
```

## Frontend Architecture

### 🎨 Next.js App Router Structure

```
frontend/
├── app/                    # App Router (Next.js 13+)
│   ├── layout.tsx         # Root layout with header
│   ├── page.tsx           # Homepage with auth logic
│   ├── dashboard/         # Protected dashboard
│   └── profile/           # Profile management
│       ├── setup/         # Initial profile creation
│       └── complete/      # Profile completion
├── components/            # Reusable UI components
│   ├── Header.tsx         # Navigation header
│   ├── AuthForm.tsx       # Authentication form
│   └── Hero.tsx           # Landing page hero
├── lib/                   # Utilities and services
│   ├── api.ts            # API client with auto-refresh
│   └── server/           # Server-side utilities
│       ├── database/     # Modular database layer
│       ├── middleware.ts # Security middleware
│       └── envConfig.ts  # Environment configuration
└── pages/api/            # API routes
    ├── auth/             # Authentication endpoints
    ├── profile/          # Profile management
    └── community/        # Community operations
```

### 🔄 Client-Side State Management

```typescript
// Enhanced homepage authentication logic
const HomePage = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const isAuth = await apiClient.isAuthenticated();
        if (isAuth) {
          const profileStatus = await apiClient.getProfileStatus();
          
          // Enhanced routing based on profile status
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
};
```

## API Architecture

### 🛡️ Security-First API Design

Every API endpoint follows a consistent security pattern:

```typescript
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // 1. Security headers
  securityHeadersMiddleware(req, res);
  
  // 2. CORS validation
  if (corsMiddleware(req, res)) return;
  
  // 3. Rate limiting
  if (rateLimitMiddleware(req, res, {windowMs: 15 * 60 * 1000, max: 20})) {
    return;
  }
  
  // 4. Method validation
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  
  // 5. Authentication (if required)
  const authResult = await authMiddleware(req, res);
  if (authResult) return;
  
  // 6. Business logic with database operations
  const { data, error } = await db.operation();
  
  // 7. Consistent response format
  return res.status(200).json({ success: true, data });
}
```

### 📊 API Endpoint Organization

```
pages/api/
├── auth/                  # Authentication endpoints
│   ├── verify-code.ts    # Enhanced access code verification
│   ├── register.ts       # Registration with resumption
│   ├── login.ts          # Simple email-based login
│   ├── refresh.ts        # Token refresh with profile status
│   └── logout.ts         # Session termination
├── profile/              # Profile management
│   ├── index.ts         # Get user profile
│   ├── status.ts        # Profile completion status
│   ├── phase1.ts        # Basic profile information
│   └── phase2.ts        # Value rankings and completion
└── community/            # Community operations
    └── my-pool.ts       # Get user's community pool info
```

## Data Flow Architecture

### 🔄 Request/Response Lifecycle

```mermaid
sequenceDiagram
    participant Client
    participant NextJS
    participant Middleware
    participant Handler
    participant Database
    participant Response
    
    Client->>NextJS: HTTP Request
    NextJS->>Middleware: Security Check
    Middleware->>Middleware: Headers + CORS + Rate Limit
    Middleware->>Handler: Validated Request
    Handler->>Database: Database Operation
    Database->>Handler: Database Result
    Handler->>Response: Format Response
    Response->>Client: JSON Response + Cookies
```

### 🗄️ Database Operation Flow

```mermaid
flowchart LR
    API[API Handler] --> Factory[Database Factory]
    Factory --> Detect{Environment Detection}
    
    Detect -->|Development| SQLite[SQLite Client]
    Detect -->|Production| Supabase[Supabase Client]
    
    SQLite --> Base[Base Client Methods]
    Supabase --> Base
    
    Base --> Result[Standardized Result]
    Result --> API
```

## Security Architecture

### 🛡️ Multi-Layer Security Model

```mermaid
graph TD
    Request[Incoming Request] --> Headers[Security Headers]
    Headers --> CORS[CORS Validation]
    CORS --> RateLimit[Rate Limiting]
    RateLimit --> Method[Method Validation]
    Method --> Auth[JWT Authentication]
    Auth --> Input[Input Validation]
    Input --> Business[Business Logic]
    Business --> Output[Response Sanitization]
    Output --> Response[Secure Response]
```

### 🔐 Token Security System

```typescript
// Dual token system for enhanced security
const securityModel = {
  accessToken: {
    purpose: 'API requests',
    lifetime: '1 hour',
    storage: 'httpOnly cookie',
    autoRefresh: true
  },
  refreshToken: {
    purpose: 'Token renewal',
    lifetime: '7 days',
    storage: 'httpOnly cookie',
    rotation: 'on use'
  },
  csrfToken: {
    purpose: 'State-changing operations',
    lifetime: 'session',
    storage: 'memory',
    validation: 'per request'
  }
};
```

## Deployment Architecture

### 🚀 Multi-Environment Strategy

```mermaid
graph TB
    subgraph "Development"
        DevNext[Next.js Dev Server]
        DevDB[SQLite Database]
        DevNext --> DevDB
    end
    
    subgraph "Production"
        Vercel[Vercel Edge Functions]
        Supabase[Supabase PostgreSQL]
        CDN[Global CDN]
        Vercel --> Supabase
        CDN --> Vercel
    end
    
    subgraph "Testing"
        Jest[Jest Test Suite]
        TestDB[In-Memory SQLite]
        Jest --> TestDB
    end
```

### 🌐 Environment Configuration

```typescript
// Automatic environment detection
const envConfig = {
  development: {
    database: 'SQLite',
    auth: 'Local JWT',
    logging: 'Console',
    storage: 'Local files'
  },
  production: {
    database: 'Supabase PostgreSQL',
    auth: 'Supabase Auth + JWT',
    logging: 'Vercel Analytics',
    storage: 'Supabase Storage'
  },
  testing: {
    database: 'In-Memory SQLite',
    auth: 'Mock JWT',
    logging: 'Test output',
    storage: 'Mock storage'
  }
};
```

## Performance Architecture

### ⚡ Optimization Strategies

1. **Database Layer**
   - SQLite for fast local development
   - Supabase with connection pooling for production
   - Automatic query optimization
   - Index-based lookups

2. **Frontend Layer**
   - Next.js automatic code splitting
   - Component-level lazy loading
   - API response caching
   - Progressive Web App capabilities

3. **API Layer**
   - Rate limiting to prevent abuse
   - Response compression
   - Automatic token refresh queuing
   - Request deduplication

### 📊 Monitoring & Analytics

```typescript
// Built-in monitoring points
const monitoringPoints = {
  database: {
    queryPerformance: 'automatic',
    connectionHealth: 'continuous',
    errorTracking: 'comprehensive'
  },
  authentication: {
    loginAttempts: 'tracked',
    tokenRefresh: 'monitored',
    securityEvents: 'logged'
  },
  api: {
    responseTime: 'measured',
    errorRates: 'tracked',
    rateLimiting: 'enforced'
  }
};
```

## Scalability Considerations

### 📈 Horizontal Scaling Support

1. **Stateless Design**: All authentication via JWT tokens
2. **Database Abstraction**: Easy migration between database systems
3. **Microservice Ready**: Modular architecture supports service extraction
4. **CDN Integration**: Static assets and API responses cacheable
5. **Environment Flexibility**: Seamless dev-to-prod scaling

### 🔄 Future Architecture Evolution

```mermaid
graph LR
    Current[Current Monolith] --> Services[Microservices]
    Services --> Auth[Auth Service]
    Services --> Profile[Profile Service]
    Services --> Matching[Matching Service]
    Services --> Community[Community Service]
    
    Auth --> AuthDB[(Auth Database)]
    Profile --> ProfileDB[(Profile Database)]
    Matching --> MatchDB[(Match Database)]
    Community --> CommunityDB[(Community Database)]
```


### Phase 2 Enhancements
- Microservices architecture
- Event-driven communication
- Advanced caching strategies
- Real-time notifications

### Scalability Improvements
- PostgreSQL migration
- Container orchestration
- API gateway implementation
- Distributed logging system
