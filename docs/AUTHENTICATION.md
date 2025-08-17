# 🔐 Authentication Flow Documentation

## Overview

Nawaah implements a sophisticated authentication system designed for Islamic matrimony platforms, emphasizing trust, community verification, and privacy while maintaining security. The system now features a **modular database architecture** with **enhanced access code resumption** capabilities.

## Authentication Strategy

### Core Principles
1. **Community-Based Access** - Users join through verified community pools
2. **Resumable Registration** - Users can continue incomplete profiles with used access codes
3. **Email-Based Identity** - Simple, familiar authentication method
4. **JWT Security** - Stateless token-based authentication with refresh tokens
5. **Privacy-First** - Minimal data collection and storage
6. **Environment Flexibility** - Automatic database selection (SQLite/Supabase)

## Enhanced Authentication Architecture

### 🏗️ Modular Authentication System

The authentication system now uses a **factory pattern** with environment-specific database clients:

```typescript
// Automatic database selection
const db = DatabaseFactory.createClient();

// Development: SQLite with local storage
// Production: Supabase with PostgreSQL
```

### 🔄 Access Code Resumption Logic

**New Feature**: Users can now resume incomplete profiles even if their access code was previously used:

```typescript
// Enhanced access code verification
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

## Authentication Flow Diagrams

### 1. Enhanced Registration Flow with Resumption

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant A as API
    participant DB as Database (SQLite/Supabase)
    participant O as Organizer
    
    Note over U,O: Phase 1: Enhanced Access Code Verification
    U->>F: Enter access code
    F->>A: POST /auth/verify-code
    A->>DB: getAccessCode(code)
    
    alt Code exists and not used
        DB-->>A: {valid: true, communityPool}
        A-->>F: {valid: true, communityPool}
        F->>U: Show community name & email form
    else Code used - Check for incomplete profiles
        A->>DB: getUsersByAccessCode(code)
        A->>DB: getProfileByUserId(user.id) for each user
        
        alt Incomplete profile found
            DB-->>A: {incompleteUser: true}
            A-->>F: {valid: true, resumeIncomplete: true}
            F->>U: Show "Resume Registration" message
        else All profiles complete
            A-->>F: {error: "Access code already used"}
            F->>U: Show error message
        end
    else Code invalid
        DB-->>A: null
        A-->>F: {error: "Invalid access code"}
        F->>U: Show error message
    end
    
    Note over U,O: Phase 2: Account Creation/Resumption
    U->>F: Enter email address
    F->>A: POST /auth/register {accessCode, email}
    A->>DB: DatabaseFactory.createClient()
    
    alt New Registration
        A->>DB: claimAccessCode(code) OR markAccessCodeAsUsed(id)
        A->>DB: createUser(email, communityPoolId)
        A->>A: Generate JWT tokens (access + refresh)
        A->>F: Set httpOnly cookies + return success
        F->>U: Redirect to /profile/setup
    else Resume Incomplete Profile
        A->>DB: getUserByEmail(email)
        A->>A: Generate JWT tokens for existing user
        A->>F: Set httpOnly cookies + return success
        F->>U: Redirect to appropriate profile step
    end
    
    Note over U,O: Phase 3: Profile Creation (Multi-Phase)
    U->>F: Complete Phase 1 (Basic Info)
    F->>A: POST /profile/phase1 (with JWT cookie)
    A->>A: Verify JWT token
    A->>DB: upsertProfilePhase1(userId, data)
    A->>F: {success: true, profile}
    F->>U: Show Phase 2 form
    
    U->>F: Complete Phase 2 (Values Ranking)
    F->>A: POST /profile/phase2 (with JWT cookie)
    A->>A: Verify JWT token
    A->>DB: upsertProfilePhase2(userId, data)
    A->>DB: SET isComplete = true
    A->>F: {success: true, profile}
    F->>U: Redirect to /dashboard
```

### 2. Enhanced Token Refresh Flow

```mermaid
sequenceDiagram
    participant F as Frontend
    participant A as API
    participant DB as Database
    
    Note over F,DB: Automatic Token Refresh with Profile Status
    F->>A: POST /auth/refresh (with refresh_token cookie)
    A->>A: Verify refresh token JWT
    A->>DB: getUserById(userId)
    
    alt User exists
        A->>DB: getProfileByUserId(userId)
        A->>A: Check profile completion status
        A->>A: Generate new access token
        A->>F: Set new auth_token cookie + profile status
        F->>F: Update client state with profile info
        
        alt Profile incomplete
            F->>F: Redirect to appropriate profile step
        else Profile complete
            F->>F: Continue to dashboard
        end
    else User not found
        A->>F: Clear cookies + 401 Unauthorized
        F->>F: Redirect to homepage
    end
```

### 3. Login Flow for Returning Users

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant A as API
    participant DB as Database
    
    U->>F: Enter email address
    F->>A: POST /auth/login {email}
    A->>DB: getUserByEmail(email)
    
    alt User exists
        A->>A: Generate JWT tokens
        A->>F: Set httpOnly cookies
        A->>DB: getProfileByUserId(userId)
        
        alt Profile complete
            F->>U: Redirect to /dashboard
        else Profile incomplete
            F->>U: Redirect to profile completion step
        else No profile
            F->>U: Redirect to /profile/setup
        end
    else User not found
        A->>F: {error: "Invalid credentials"}
        F->>U: Show error message
    end
```

## Security Implementation

### 🔐 JWT Token Strategy

**Dual Token System:**
- **Access Token**: Short-lived (1 hour), used for API requests
- **Refresh Token**: Long-lived (7 days), used to generate new access tokens

```typescript
// Token generation
const accessToken = jwt.sign(
  { userId, type: 'access' },
  jwtSecret,
  { expiresIn: '1h' }
);

const refreshToken = jwt.sign(
  { userId, type: 'refresh' },
  jwtSecret,
  { expiresIn: '7d' }
);
```

### 🍪 Secure Cookie Configuration

```typescript
const cookieOptions = {
  httpOnly: true,                    // Prevent XSS
  secure: isProd,                    // HTTPS only in production
  sameSite: isProd ? 'none' : 'lax', // Cross-origin support
  path: '/',                         // Available site-wide
  maxAge: tokenTTL                   // Automatic expiration
};
```

### 🛡️ Security Headers & Middleware

```typescript
// Applied to all API routes
securityHeadersMiddleware(req, res);
corsMiddleware(req, res);
rateLimitMiddleware(req, res, { windowMs: 15 * 60 * 1000, max: 20 });
```

## Database Integration

### 🏗️ Environment-Specific Clients

The authentication system automatically adapts to different database backends:

#### Development Environment (SQLite)
```typescript
class DevelopmentDatabaseClient extends BaseDatabaseClient {
  // SQLite-specific implementations
  async getUserByEmail(email: string) {
    return this.sqliteDb.prepare(
      'SELECT id, email FROM users WHERE email = ?'
    ).get(email);
  }
}
```

#### Production Environment (Supabase)
```typescript
class ProductionDatabaseClient extends BaseDatabaseClient {
  // Supabase-specific implementations
  async getUserByEmail(email: string) {
    return await this.supabaseClient
      .from('users')
      .select('id, email')
      .eq('email', email)
      .maybeSingle();
  }
}
```

### 🔄 Unified Database Interface

All authentication operations use a consistent interface:

```typescript
// Works with both SQLite and Supabase
const { data: user, error } = await db.getUserByEmail(email);
const { data: profile, error } = await db.getProfileByUserId(userId);
const { data: accessCode, error } = await db.getAccessCode(code);
```

## API Endpoint Documentation

### POST /auth/verify-code

**Enhanced Access Code Verification**

```typescript
// Request
{
  "accessCode": "DEMO001"
}

// Response - Valid unused code
{
  "valid": true,
  "communityPool": {
    "id": 1,
    "name": "Local Development Pool",
    "location": "Localhost"
  }
}

// Response - Valid code with incomplete profile resumption
{
  "valid": true,
  "resumeIncomplete": true,
  "communityPool": {
    "id": 1,
    "name": "Local Development Pool"
  }
}

// Response - Invalid/fully used code
{
  "error": "access_code_already_used",
  "message": "Access code has already been used for a completed profile",
  "valid": false
}
```

### POST /auth/register

**Enhanced Registration with Profile Resumption**

```typescript
// Request
{
  "accessCode": "DEMO001",
  "email": "user@example.com"
}

// Response - Success (sets httpOnly cookies)
{
  "success": true,
  "message": "Registration successful",
  "user": {
    "id": "123",
    "email": "user@example.com"
  }
}

// Response - Resuming incomplete profile
{
  "success": true,
  "message": "Registration resumed",
  "user": {
    "id": "123",
    "email": "user@example.com"
  },
  "resumed": true
}
```

### POST /auth/refresh

**Enhanced Token Refresh with Profile Status**

```typescript
// Request (automatic - uses refresh_token cookie)
// No body required

// Response - Success with profile status
{
  "success": true,
  "message": "Token refreshed successfully",
  "profileStatus": {
    "hasProfile": true,
    "isComplete": false
  }
}

// Response - Invalid refresh token
{
  "error": "Invalid or expired refresh token"
}
```

### POST /auth/login

**Simplified Login for Returning Users**

```typescript
// Request
{
  "email": "user@example.com"
}

// Response - Success (sets httpOnly cookies)
{
  "success": true,
  "message": "Login successful",
  "user": {
    "id": "123",
    "email": "user@example.com"
  }
}
```

## Error Handling

### 🚨 Error Response Format

```typescript
interface ErrorResponse {
  error: string;
  message?: string;
  details?: any;
  requestId?: string;
}
```

### 📊 Common Error Scenarios

| Error Code | Scenario | Client Action |
|------------|----------|---------------|
| `invalid_access_code` | Code doesn't exist | Show error, allow retry |
| `access_code_already_used` | Code used, all profiles complete | Show error, suggest contacting organizer |
| `email_already_registered` | Email exists in system | Redirect to login |
| `invalid_token` | JWT expired/invalid | Clear tokens, redirect to login |
| `profile_incomplete` | User has incomplete profile | Redirect to profile completion |
| `rate_limit_exceeded` | Too many requests | Show cooldown message |

## Client-Side Integration

### 🔄 Homepage Authentication Logic

```typescript
// Enhanced homepage authentication check
useEffect(() => {
  const checkAuth = async () => {
    try {
      const isAuth = await apiClient.isAuthenticated();
      if (isAuth) {
        const profileStatus = await apiClient.getProfileStatus();
        setIsAuthenticated(true);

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
      // Enhanced error handling
      if (error.message.includes('profile') || error.message.includes('incomplete')) {
        // Try to recover from profile-related errors
        const isAuth = await apiClient.isAuthenticated();
        if (isAuth) {
          router.push('/profile/setup');
          return;
        }
      }
      
      // Clear invalid tokens and show error
      await apiClient.logout();
      setAuthError('Authentication session expired. Please sign in again.');
    }
  };

  checkAuth();
}, [router]);
```

### 🔄 Automatic Token Refresh

```typescript
// API client with automatic refresh
class ApiClient {
  private async queueRefresh(): Promise<void> {
    if (!this.refreshPromise) {
      this.refreshPromise = this.refreshToken().finally(() => {
        this.refreshPromise = undefined;
      });
    }
    return this.refreshPromise;
  }

  // Intercept 401 responses and refresh token
  interceptors.response.use(
    (response) => response,
    async (error) => {
      if (error.response?.status === 401 && !config._retry) {
        config._retry = true;
        await this.queueRefresh();
        return this.client(config);
      }
      return Promise.reject(error);
    }
  );
}
```

## Testing Strategy

### 🧪 Authentication Flow Tests

```typescript
describe('Enhanced Authentication Flow', () => {
  it('handles incomplete profile resumption', async () => {
    // Mock used access code with incomplete profile
    mockDb.getAccessCode.mockResolvedValue({
      data: { id: 1, code: 'TEST123', isUsed: true }
    });
    
    mockDb.getUsersByAccessCode.mockResolvedValue({
      data: [{ id: 1, email: 'test@example.com' }]
    });
    
    mockDb.getProfileByUserId.mockResolvedValue({
      data: { id: 1, isComplete: false }
    });

    const response = await verifyHandler(req, res);
    expect(response.body).toMatchObject({
      valid: true,
      resumeIncomplete: true
    });
  });
});
```

## Security Considerations

### 🛡️ Protection Mechanisms

1. **Rate Limiting**: Prevents brute force attacks
2. **CSRF Protection**: Custom tokens for state-changing operations
3. **XSS Prevention**: HttpOnly cookies, input sanitization
4. **SQL Injection**: Parameterized queries, ORM usage
5. **HTTPS Enforcement**: Secure cookies in production
6. **Token Rotation**: Refresh tokens for security

### 🔒 Data Privacy

1. **Minimal PII**: Only email, first name, last name stored
2. **Secure Logging**: PII redaction in logs
3. **Cookie Security**: HttpOnly, Secure, SameSite attributes
4. **Session Management**: Automatic token expiration

### 🚨 Incident Response

1. **Invalid Token Detection**: Automatic cleanup and redirect
2. **Suspicious Activity**: Rate limiting and logging
3. **Database Errors**: Graceful fallbacks and error logging
4. **Security Headers**: Comprehensive security headers on all responses
