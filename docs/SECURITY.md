# 🔒 Security Guide

## Security Overview

Shajrah Match implements a multi-layered security approach designed specifically for Islamic matrimony platforms, balancing user privacy, data protection, and community trust.

## Security Architecture

### Defense in Depth Strategy

```mermaid
graph TB
    subgraph "External Layer"
        CDN[CDN & DDoS Protection]
        WAF[Web Application Firewall]
    end
    
    subgraph "Network Layer"
        LB[Load Balancer]
        SSL[SSL/TLS Encryption]
    end
    
    subgraph "Application Layer"
        RateLimit[Rate Limiting]
        Auth[Authentication]
        RBAC[Role-Based Access Control]
        Input[Input Validation]
    end
    
    subgraph "Data Layer"
        Encryption[Data Encryption]
        Backup[Secure Backups]
        Audit[Audit Logging]
    end
    
    CDN --> WAF
    WAF --> LB
    LB --> SSL
    SSL --> RateLimit
    RateLimit --> Auth
    Auth --> RBAC
    RBAC --> Input
    Input --> Encryption
    Encryption --> Backup
    Backup --> Audit
```

## Authentication & Authorization Security

### JWT Token Security

#### Current Implementation
```typescript
// Token generation with secure configuration
const generateAccessToken = (userId: string, email: string, role: string) => {
  return jwt.sign(
    { userId, email, role },
    process.env.JWT_SECRET!, // 256-bit secret minimum
    { 
      expiresIn: '7d',
      algorithm: 'HS256',
      issuer: 'shajrah-match',
      audience: 'shajrah-users'
    }
  );
};
```

#### Security Recommendations

1. **Production Token Storage**
   ```typescript
   // Current: localStorage (development only)
   localStorage.setItem('shajrah_auth_token', token);
   
   // Recommended: httpOnly cookies
   res.cookie('auth_token', token, {
     httpOnly: true,        // Prevents XSS access
     secure: true,          // HTTPS only
     sameSite: 'strict',    // CSRF protection
     maxAge: 7 * 24 * 60 * 60 * 1000
   });
   ```

2. **Token Rotation**
   ```typescript
   // Implement refresh token pattern
   interface TokenPair {
     accessToken: string;   // Short-lived (15 minutes)
     refreshToken: string;  // Long-lived (7 days)
   }
   ```

### Access Code Security

```typescript
// Cryptographically secure code generation
const generateAccessCode = (): string => {
  const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const array = new Uint8Array(8);
  crypto.getRandomValues(array);
  
  return Array.from(array, byte => 
    charset[byte % charset.length]
  ).join('');
};

// Rate limiting for access code attempts
const accessCodeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per window
  skipSuccessfulRequests: true,
  message: 'Too many access code attempts'
});
```

## Input Validation & Sanitization

### Server-Side Validation

```typescript
import { body, validationResult } from 'express-validator';
import DOMPurify from 'isomorphic-dompurify';

// Profile validation rules
export const profileValidation = [
  body('firstName')
    .trim()
    .isLength({ min: 1, max: 50 })
    .matches(/^[a-zA-Z\s]+$/)
    .withMessage('First name contains invalid characters'),
    
  body('age')
    .isInt({ min: 18, max: 65 })
    .withMessage('Age must be between 18 and 65'),
    
  body('bio')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .customSanitizer((value) => DOMPurify.sanitize(value)),
    
  body('email')
    .isEmail()
    .normalizeEmail()
    .custom(async (email) => {
      // Check for disposable email domains
      const disposableDomains = ['tempmail.com', '10minutemail.com'];
      const domain = email.split('@')[1];
      if (disposableDomains.includes(domain)) {
        throw new Error('Disposable email addresses are not allowed');
      }
    })
];
```

### XSS Prevention

```typescript
// Content Security Policy
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "fonts.googleapis.com"],
      fontSrc: ["'self'", "fonts.gstatic.com"],
      scriptSrc: ["'self'", "'strict-dynamic'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      frameSrc: ["'none'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"]
    }
  }
}));

// HTML sanitization for user inputs
const sanitizeUserInput = (input: string): string => {
  return DOMPurify.sanitize(input, {
    ALLOWED_TAGS: [], // No HTML tags allowed
    ALLOWED_ATTR: []
  });
};
```

## SQL Injection Prevention

### Prisma ORM Protection

```typescript
// Prisma automatically prevents SQL injection
// through parameterized queries and type safety

// SAFE: Prisma handles parameterization
const user = await prisma.user.findUnique({
  where: { email: userEmail } // Automatically parameterized
});

// SAFE: Prisma query builder
const matches = await prisma.match.findMany({
  where: {
    seekerId: userId,
    status: 'PENDING_REVIEW',
    createdAt: {
      gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    }
  }
});

// AVOID: Raw queries (if absolutely necessary, use parameterization)
const result = await prisma.$queryRaw`
  SELECT * FROM users WHERE id = ${userId}
`; // Prisma automatically parameterizes even raw queries
```

## Data Privacy & Protection

### GDPR Compliance Framework

```typescript
interface PrivacyControls {
  dataMinimization: boolean;    // Collect only necessary data
  consentManagement: boolean;   // Explicit user consent
  rightToAccess: boolean;       // Users can view their data
  rightToRectification: boolean; // Users can correct data
  rightToErasure: boolean;      // Users can delete accounts
  dataPortability: boolean;     // Users can export data
}

// Data export functionality
export const exportUserData = async (userId: string) => {
  const userData = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      profile: true,
      matchesAsSeeker: {
        include: { decisions: true }
      },
      matchDecisions: true
    }
  });
  
  return {
    personal_data: {
      email: userData.email,
      profile: userData.profile,
      created_at: userData.createdAt
    },
    matching_data: {
      matches_received: userData.matchesAsSeeker,
      decisions_made: userData.matchDecisions
    }
  };
};
```

### Data Encryption

```typescript
// Environment variables encryption
require('dotenv').config();

// Database field encryption (for sensitive data)
import crypto from 'crypto';

const encryptSensitiveData = (data: string): string => {
  const algorithm = 'aes-256-gcm';
  const key = crypto.scryptSync(process.env.ENCRYPTION_KEY!, 'salt', 32);
  const iv = crypto.randomBytes(16);
  
  const cipher = crypto.createCipher(algorithm, key);
  cipher.setAAD(Buffer.from('shajrah-match'));
  
  let encrypted = cipher.update(data, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const authTag = cipher.getAuthTag();
  
  return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
};
```

## Rate Limiting & DDoS Protection

### Multi-Layer Rate Limiting

```typescript
import rateLimit from 'express-rate-limit';
import slowDown from 'express-slow-down';

// Global rate limiting
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  message: 'Too many requests from this IP',
  standardHeaders: true,
  legacyHeaders: false
});

// Authentication endpoints (stricter)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5, // Only 5 auth attempts per window
  skipSuccessfulRequests: true
});

// Progressive delay for suspicious activity
const speedLimiter = slowDown({
  windowMs: 15 * 60 * 1000,
  delayAfter: 50, // Allow 50 requests per window at full speed
  delayMs: 500,   // Add 500ms delay after threshold
  maxDelayMs: 20000 // Max delay of 20 seconds
});

// Apply to routes
app.use('/api', globalLimiter);
app.use('/api/auth', authLimiter);
app.use('/api', speedLimiter);
```

### Advanced Protection Strategies

```typescript
// IP-based suspicious activity detection
interface SecurityMetrics {
  failedLogins: Map<string, { count: number; lastAttempt: Date }>;
  suspiciousIPs: Set<string>;
  blockedIPs: Set<string>;
}

const securityMetrics: SecurityMetrics = {
  failedLogins: new Map(),
  suspiciousIPs: new Set(),
  blockedIPs: new Set()
};

// Monitor failed authentication attempts
const trackFailedLogin = (ip: string) => {
  const current = securityMetrics.failedLogins.get(ip) || { count: 0, lastAttempt: new Date() };
  current.count++;
  current.lastAttempt = new Date();
  
  if (current.count >= 10) {
    securityMetrics.suspiciousIPs.add(ip);
    logger.warn(`Suspicious IP detected: ${ip}`, { failedAttempts: current.count });
  }
  
  if (current.count >= 20) {
    securityMetrics.blockedIPs.add(ip);
    logger.error(`IP blocked for excessive failed attempts: ${ip}`);
  }
  
  securityMetrics.failedLogins.set(ip, current);
};
```

## Session Security

### Session Management

```typescript
// Secure session configuration
app.use(session({
  secret: process.env.SESSION_SECRET!,
  name: 'shajrah.sid', // Don't use default session name
  resave: false,
  saveUninitialized: false,
  rolling: true, // Reset expiry on activity
  cookie: {
    secure: process.env.NODE_ENV === 'production', // HTTPS only in production
    httpOnly: true, // Prevent XSS access
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    sameSite: 'strict' // CSRF protection
  },
  store: new RedisStore({
    client: redisClient,
    prefix: 'sess:shajrah:'
  })
}));
```

### Session Validation

```typescript
// Validate session integrity
const validateSession = async (req: Request, res: Response, next: NextFunction) => {
  if (req.session && req.session.userId) {
    // Verify user still exists and is active
    const user = await prisma.user.findUnique({
      where: { id: req.session.userId, isActive: true }
    });
    
    if (!user) {
      req.session.destroy((err) => {
        if (err) logger.error('Session destruction error:', err);
      });
      return res.status(401).json({ error: 'Invalid session' });
    }
    
    // Update last activity
    req.session.lastActivity = new Date();
  }
  
  next();
};
```

## Security Monitoring & Logging

### Comprehensive Security Logging

```typescript
import winston from 'winston';

// Security-focused logger
const securityLogger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ 
      filename: 'logs/security.log',
      level: 'warn'
    }),
    new winston.transports.File({ 
      filename: 'logs/security-error.log',
      level: 'error'
    })
  ]
});

// Security event logging
const logSecurityEvent = (event: string, details: any, req: Request) => {
  securityLogger.warn(event, {
    timestamp: new Date().toISOString(),
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    userId: req.user?.id,
    details
  });
};

// Usage examples
logSecurityEvent('FAILED_LOGIN_ATTEMPT', { email }, req);
logSecurityEvent('SUSPICIOUS_ACCESS_CODE_ATTEMPT', { code }, req);
logSecurityEvent('UNAUTHORIZED_ACCESS_ATTEMPT', { resource: req.path }, req);
```

### Real-time Security Alerts

```typescript
// Security alert system
interface SecurityAlert {
  level: 'low' | 'medium' | 'high' | 'critical';
  event: string;
  details: any;
  timestamp: Date;
}

const sendSecurityAlert = async (alert: SecurityAlert) => {
  if (alert.level === 'critical') {
    // Immediate notification to admins
    await notifyAdmins(alert);
  }
  
  if (alert.level === 'high') {
    // Slack/email notification
    await sendSlackAlert(alert);
  }
  
  // Log all alerts
  securityLogger.error('Security Alert', alert);
};
```

## Vulnerability Management

### Known Security Risks & Mitigations

| Risk | Severity | Mitigation | Status |
|------|----------|------------|--------|
| JWT in localStorage | Medium | Implement httpOnly cookies | Planned |
| No 2FA | Medium | Add optional 2FA for sensitive accounts | Future |
| Basic rate limiting | Low | Implement adaptive rate limiting | Planned |
| Single point of failure | Medium | Load balancing & redundancy | Future |
| No request signing | Low | Implement HMAC request signing | Future |

### Security Testing

```typescript
// Security test examples
describe('Security Tests', () => {
  it('should prevent SQL injection attempts', async () => {
    const maliciousInput = "'; DROP TABLE users; --";
    
    const response = await request(app)
      .post('/api/profile/phase1')
      .send({ firstName: maliciousInput })
      .expect(400);
    
    // Verify database integrity
    const userCount = await prisma.user.count();
    expect(userCount).toBeGreaterThan(0);
  });
  
  it('should sanitize XSS attempts', async () => {
    const xssPayload = '<script>alert("XSS")</script>';
    
    const response = await request(app)
      .post('/api/profile/phase1')
      .send({ bio: xssPayload })
      .expect(400);
  });
  
  it('should enforce rate limits', async () => {
    const requests = Array(10).fill(null).map(() =>
      request(app).post('/api/auth/login').send({ email: 'test@test.com' })
    );
    
    const responses = await Promise.all(requests);
    const rateLimited = responses.some(r => r.status === 429);
    expect(rateLimited).toBe(true);
  });
});
```

### Dependency Security

```bash
# Regular security audits
npm audit
npm audit fix

# Use tools like Snyk for continuous monitoring
npx snyk test
npx snyk monitor
```

## Incident Response Plan

### Security Incident Workflow

```mermaid
flowchart TD
    A[Security Incident Detected] --> B{Severity Assessment}
    
    B -->|Low| C[Log & Monitor]
    B -->|Medium| D[Alert Security Team]
    B -->|High| E[Immediate Response]
    B -->|Critical| F[Emergency Protocol]
    
    C --> G[Continue Monitoring]
    D --> H[Investigate & Document]
    E --> I[Contain & Mitigate]
    F --> J[System Lockdown]
    
    H --> K[Implement Fix]
    I --> K
    J --> L[Assess Damage]
    
    K --> M[Verify Resolution]
    L --> N[Recovery Plan]
    
    M --> O[Post-Incident Review]
    N --> O
    
    O --> P[Update Security Measures]
```

### Incident Response Procedures

1. **Detection & Alert**
   - Automated monitoring systems
   - User reports
   - Security team identification

2. **Assessment & Classification**
   - Severity level determination
   - Impact assessment
   - Resource allocation

3. **Containment**
   - Isolate affected systems
   - Prevent further damage
   - Preserve evidence

4. **Recovery**
   - Restore normal operations
   - Apply security patches
   - Monitor for recurrence

5. **Post-Incident**
   - Document lessons learned
   - Update security procedures
   - Improve detection systems

## Security Compliance

### Islamic Values Compliance

1. **Privacy (Sitr)**
   - Minimal data collection
   - Appropriate data sharing controls
   - Respect for personal boundaries

2. **Trust (Amanah)**
   - Transparent data handling
   - Secure data protection
   - Honest security communications

3. **Community (Ummah)**
   - Community-based verification
   - Local accountability measures
   - Trusted authority involvement

### Technical Compliance

1. **Data Protection**
   - GDPR compliance framework
   - User consent management
   - Right to be forgotten

2. **Security Standards**
   - OWASP Top 10 compliance
   - Regular security assessments
   - Penetration testing

3. **Audit Requirements**
   - Comprehensive audit logging
   - Regular security reviews
   - Third-party assessments

## Production Security Checklist

### Pre-Deployment Security

- [ ] Environment variables secured
- [ ] HTTPS enforced
- [ ] Database credentials rotated
- [ ] Security headers configured
- [ ] Rate limiting implemented
- [ ] Input validation complete
- [ ] Authentication mechanisms tested
- [ ] Backup procedures verified
- [ ] Monitoring systems active
- [ ] Incident response plan ready

### Ongoing Security Maintenance

- [ ] Regular dependency updates
- [ ] Security patch management
- [ ] Log analysis and monitoring
- [ ] Performance and security metrics
- [ ] User access reviews
- [ ] Backup verification
- [ ] Disaster recovery testing
- [ ] Security training updates
