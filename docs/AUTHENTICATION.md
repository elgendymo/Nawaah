# 🔐 Authentication Flow Documentation

## Overview

Shajrah Match implements a unique authentication system designed for Islamic matrimony platforms, emphasizing trust, community verification, and privacy while maintaining security.

## Authentication Strategy

### Core Principles
1. **Community-Based Access** - Users join through verified community pools
2. **One-Time Codes** - Prevents spam and ensures serious intentions
3. **Email-Based Identity** - Simple, familiar authentication method
4. **JWT Security** - Stateless token-based authentication
5. **Privacy-First** - Minimal data collection and storage

## Authentication Flow Diagrams

### 1. Complete Registration Flow

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant A as API
    participant DB as Database
    participant O as Organizer
    
    Note over U,O: Phase 1: Access Code Verification
    U->>F: Enter access code
    F->>A: POST /auth/verify-code
    A->>DB: SELECT * FROM access_codes WHERE code = ?
    
    alt Code exists and not used
        DB-->>A: {valid: true, communityPool}
        A-->>F: {valid: true, communityPool}
        F->>U: Show community name & email form
    else Code invalid or used
        DB-->>A: null or {isUsed: true}
        A-->>F: {error: "Invalid or used access code"}
        F->>U: Show error message
    end
    
    Note over U,O: Phase 2: Account Creation
    U->>F: Enter email address
    F->>A: POST /auth/register {accessCode, email}
    A->>DB: BEGIN TRANSACTION
    
    alt Email not registered
        A->>DB: INSERT INTO users (email, communityPoolId)
        A->>DB: UPDATE access_codes SET isUsed=true
        A->>DB: COMMIT
        A->>A: Generate JWT token
        A-->>F: {token, user, communityPool}
        F->>F: Store token in localStorage
        F->>U: Redirect to profile setup
    else Email already exists
        A->>DB: ROLLBACK
        A-->>F: {error: "Email already registered"}
        F->>U: Show login option
    end
```

### 2. Login Flow for Returning Users

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant A as API
    participant DB as Database
    
    U->>F: Enter registered email
    F->>A: POST /auth/login {email}
    A->>DB: SELECT * FROM users WHERE email = ? AND isActive = true
    
    alt User exists and active
        DB-->>A: User data with community pool
        A->>A: Generate new JWT token
        A-->>F: {token, user, communityPool}
        F->>F: Store token in localStorage
        
        Note over F: Check profile completion status
        F->>A: GET /profile/status
        A->>DB: SELECT isComplete FROM profiles WHERE userId = ?
        DB-->>A: Profile status
        A-->>F: {hasProfile, isComplete}
        
        alt Profile incomplete
            F->>U: Redirect to profile completion
        else Profile complete
            F->>U: Redirect to dashboard
        end
    else User not found
        A-->>F: {error: "User not found"}
        F->>U: Show registration option
    end
```

### 3. Protected Route Access Flow

```mermaid
sequenceDiagram
    participant F as Frontend
    participant A as API
    participant M as Auth Middleware
    participant DB as Database
    
    F->>A: Request with Authorization header
    A->>M: Check authentication
    M->>M: Extract JWT token from header
    
    alt Token exists
        M->>M: Verify JWT signature
        alt Token valid
            M->>M: Decode user ID from token
            M->>DB: SELECT * FROM users WHERE id = ? AND isActive = true
            alt User exists and active
                DB-->>M: User data
                M->>A: Add user to request object
                A->>A: Process request
                A-->>F: Success response
            else User not found/inactive
                M-->>F: {error: "Invalid token", status: 401}
            end
        else Token invalid/expired
            M-->>F: {error: "Invalid or expired token", status: 403}
        end
    else No token
        M-->>F: {error: "Access token required", status: 401}
    end
```

## Implementation Details

### JWT Token Structure

```typescript
interface JWTPayload {
  userId: string;      // User's unique identifier
  email: string;       // User's email address
  role: string;        // User role (SEEKER, ORGANIZER, etc.)
  iat: number;         // Issued at timestamp
  exp: number;         // Expiration timestamp (7 days)
}
```

### Token Generation

```typescript
export const generateAccessToken = (userId: string, email: string, role: string) => {
  return jwt.sign(
    { userId, email, role },
    process.env.JWT_SECRET!,
    { expiresIn: '7d' }
  );
};
```

### Authentication Middleware

```typescript
export const authenticateToken = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN
  
  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
    
    // Verify user still exists and is active
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId, isActive: true }
    });
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid token' });
    }
    
    req.user = {
      id: user.id,
      email: user.email,
      role: user.role
    };
    
    next();
  } catch (error) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
};
```

## Frontend Authentication Management

### API Client Configuration

```typescript
class ApiClient {
  private client: AxiosInstance;
  
  constructor() {
    this.client = axios.create({
      baseURL: `${API_BASE_URL}/api`,
      headers: { 'Content-Type': 'application/json' }
    });
    
    // Add auth token to requests
    this.client.interceptors.request.use((config) => {
      const token = this.getAuthToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });
    
    // Handle auth errors
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          this.clearAuthToken();
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }
    );
  }
}
```

### Token Storage Strategy

```typescript
// Current Implementation (Development)
localStorage.setItem('shajrah_auth_token', token);

// Recommended for Production
// Use httpOnly cookies instead of localStorage
```

## Security Measures

### Access Code Security

1. **Code Generation**
   - Cryptographically secure random codes
   - Minimum 6 characters, mixed case + numbers
   - One-time use only
   - Expiration dates (optional)

2. **Code Distribution**
   - Manual distribution by community organizers
   - Verified community members only
   - Tracked usage and audit logs

### JWT Security

1. **Token Configuration**
   - Strong secret key (256-bit minimum)
   - Short expiration time (7 days)
   - No sensitive data in payload
   - Proper algorithm specification (HS256)

2. **Token Validation**
   - Signature verification on every request
   - User existence check in database
   - Active user status verification
   - Proper error handling

### Rate Limiting

```typescript
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP'
});

app.use('/api', limiter);
```

## Role-Based Access Control

### User Roles

```typescript
enum UserRole {
  SEEKER = 'SEEKER',          // Regular users looking for matches
  GUARDIAN = 'GUARDIAN',       // Parents/Wali accounts (future)
  ORGANIZER = 'ORGANIZER',     // Community pool managers
  ADMIN = 'ADMIN'             // Platform administrators
}
```

### Permission Matrix

| Resource | SEEKER | GUARDIAN | ORGANIZER | ADMIN |
|----------|--------|----------|-----------|-------|
| View own profile | ✅ | ✅ | ✅ | ✅ |
| Edit own profile | ✅ | ❌ | ✅ | ✅ |
| View matches | ✅ | ✅ | ❌ | ✅ |
| Make match decisions | ✅ | ✅ | ❌ | ✅ |
| View pool statistics | ❌ | ❌ | ✅ | ✅ |
| Manage pool members | ❌ | ❌ | ✅ | ✅ |
| Create access codes | ❌ | ❌ | ✅ | ✅ |
| System administration | ❌ | ❌ | ❌ | ✅ |

### Role Middleware Implementation

```typescript
export const requireRole = (roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
};

// Usage example
router.get('/stats', authenticateToken, requireRole(['ORGANIZER', 'ADMIN']), getPoolStats);
```

## Security Best Practices

### Production Recommendations

1. **Token Storage**
   ```typescript
   // Instead of localStorage, use httpOnly cookies
   res.cookie('auth_token', token, {
     httpOnly: true,
     secure: true,
     sameSite: 'strict',
     maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
   });
   ```

2. **HTTPS Enforcement**
   ```typescript
   app.use((req, res, next) => {
     if (req.header('x-forwarded-proto') !== 'https') {
       res.redirect(`https://${req.header('host')}${req.url}`);
     } else {
       next();
     }
   });
   ```

3. **CORS Configuration**
   ```typescript
   app.use(cors({
     origin: process.env.FRONTEND_URL,
     credentials: true,
     optionsSuccessStatus: 200
   }));
   ```

4. **Additional Security Headers**
   ```typescript
   app.use(helmet({
     contentSecurityPolicy: {
       directives: {
         defaultSrc: ["'self'"],
         styleSrc: ["'self'", "'unsafe-inline'"],
         scriptSrc: ["'self'"],
         imgSrc: ["'self'", "data:", "https:"]
       }
     }
   }));
   ```

## Error Handling

### Authentication Errors

```typescript
// Standardized error responses
const AuthErrors = {
  INVALID_ACCESS_CODE: {
    code: 'INVALID_ACCESS_CODE',
    message: 'Access code is invalid or has already been used',
    status: 400
  },
  USER_NOT_FOUND: {
    code: 'USER_NOT_FOUND',
    message: 'No account found with this email address',
    status: 404
  },
  TOKEN_EXPIRED: {
    code: 'TOKEN_EXPIRED',
    message: 'Your session has expired. Please log in again',
    status: 401
  },
  INSUFFICIENT_PERMISSIONS: {
    code: 'INSUFFICIENT_PERMISSIONS',
    message: 'You do not have permission to access this resource',
    status: 403
  }
};
```

### Frontend Error Handling

```typescript
// Centralized auth error handling
const handleAuthError = (error: any) => {
  switch (error.response?.data?.code) {
    case 'TOKEN_EXPIRED':
      apiClient.logout();
      router.push('/login');
      break;
    case 'INSUFFICIENT_PERMISSIONS':
      router.push('/unauthorized');
      break;
    default:
      setError(error.response?.data?.message || 'Authentication failed');
  }
};
```

## Testing Authentication

### Unit Tests

```typescript
describe('Authentication Middleware', () => {
  it('should reject requests without token', async () => {
    const response = await request(app)
      .get('/api/profile')
      .expect(401);
    
    expect(response.body.error).toBe('Access token required');
  });
  
  it('should accept valid JWT token', async () => {
    const token = generateAccessToken(userId, email, 'SEEKER');
    
    const response = await request(app)
      .get('/api/profile')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
  });
});
```

### Integration Tests

```typescript
describe('Registration Flow', () => {
  it('should complete full registration process', async () => {
    // Step 1: Verify access code
    const verifyResponse = await request(app)
      .post('/api/auth/verify-code')
      .send({ accessCode: 'TEST123' })
      .expect(200);
    
    // Step 2: Register with email
    const registerResponse = await request(app)
      .post('/api/auth/register')
      .send({ 
        accessCode: 'TEST123',
        email: 'test@example.com'
      })
      .expect(201);
    
    expect(registerResponse.body.token).toBeDefined();
    expect(registerResponse.body.user.email).toBe('test@example.com');
  });
});
```

## Monitoring & Logging

### Authentication Events

```typescript
// Log all authentication events
logger.info('User registration attempt', {
  email: user.email,
  communityPool: pool.name,
  timestamp: new Date().toISOString(),
  ip: req.ip,
  userAgent: req.get('User-Agent')
});

logger.warn('Invalid access code attempt', {
  code: accessCode,
  ip: req.ip,
  timestamp: new Date().toISOString()
});
```

### Security Metrics

- Failed authentication attempts per IP
- Access code usage patterns
- Token expiration rates
- Unusual login patterns
- Role permission violations
