# Error Handling and Logging System

This document describes the centralized error handling and logging system for the Nawaah application.

## Overview

The system provides:
- **Centralized error codes** with user-friendly messages
- **Structured logging** with trace ID propagation
- **Standardized API responses** with `{ok, next?, errorCode?, traceId}` format
- **Client-server trace correlation** for debugging
- **Production-safe logging** with sensitive data protection

## Quick Start

### 1. Using Error Handling in Components

```typescript
import { getErrorMessage } from '@/ui/errors';
import { logger } from '@/lib/logging';
import { isApiResponse, isErrorResponse } from '@/lib/errors';

function MyComponent() {
  const [error, setError] = useState('');
  
  const handleSubmit = async () => {
    try {
      logger.userAction('form_submission_started');
      
      const res = await apiFetchClient('/api/endpoint', {
        method: 'POST',
        headers: { 'X-Trace-Id': crypto.randomUUID() }
      });
      
      const json = await res.json();
      
      if (isApiResponse(json) && isErrorResponse(json)) {
        setError(getErrorMessage(json.errorCode));
        return;
      }
      
      // Handle success
      
    } catch (error) {
      setError(getErrorMessage('network_error'));
      logger.error('Network error', {}, error);
    }
  };
}
```

### 2. Using Logging in API Routes

```typescript
import { createRequestLogger, LogUtils } from '@/lib/logging';
import { ErrorFactory, CommonErrors } from '@/lib/errors';

export async function POST(req: NextRequest) {
  const traceId = LogUtils.getTraceIdFromHeaders(
    Object.fromEntries(req.headers.entries())
  );
  const logger = createRequestLogger(traceId);
  
  try {
    logger.info('Request started');
    
    // Your logic here
    
    return NextResponse.json(
      ErrorFactory.createSuccessResponse(data, undefined, traceId),
      { headers: { 'X-Trace-Id': traceId } }
    );
    
  } catch (error) {
    logger.error('Request failed', {}, error);
    return NextResponse.json(
      CommonErrors.serverError(traceId),
      { status: 500, headers: { 'X-Trace-Id': traceId } }
    );
  }
}
```

## Error Codes

All error codes are centralized in `lib/errors/index.ts`:

### Authentication & Access
- `invalid_code` - Invalid access code
- `code_used` - Access code already used  
- `account_suspended` - Account suspended
- `unauthorized` - Authentication required
- `forbidden` - Permission denied

### Network & Server
- `network_error` - Connection problems
- `server_error` - Internal server error
- `timeout` - Request timeout
- `rate_limited` - Too many requests

### Validation & Input
- `invalid_input` - Invalid input data
- `validation_error` - Form validation failed
- `missing_required_field` - Required field missing

### Profile & Data
- `profile_incomplete` - Profile not complete
- `profile_save_error` - Failed to save profile
- `user_not_found` - User not found

## API Response Format

All API responses follow this standardized format:

```typescript
interface ApiResponse<T = any> {
  ok: boolean;              // Success/failure indicator
  data?: T;                 // Response data (success only)
  next?: string;            // Next step for user flow
  errorCode?: ErrorCode;    // Error code (failure only)
  message?: string;         // Human-readable message
  traceId: string;         // Request trace ID
}
```

### Success Response
```json
{
  "ok": true,
  "data": { "userId": "123" },
  "next": "dashboard",
  "traceId": "abc-123"
}
```

### Error Response
```json
{
  "ok": false,
  "errorCode": "invalid_code",
  "message": "That code doesn't look right. Please check and try again.",
  "next": "collect_contact",
  "traceId": "abc-123"
}
```

## Logging System

### Log Levels
- `DEBUG` - Detailed debugging information
- `INFO` - General informational messages
- `WARN` - Warning conditions
- `ERROR` - Error conditions requiring attention

### Production Behavior
- **Client**: Only ERROR and WARN levels are logged
- **Server**: All levels logged, structured JSON format
- **Sensitive Data**: Automatically redacted from logs

### Trace ID Propagation
Trace IDs flow through the entire request lifecycle:

```
Client (traceId) → API Route (same traceId) → Database (same traceId)
```

This enables correlation of logs across all components.

### Log Context
Each log entry includes:
- `traceId` - Request correlation ID
- `timestamp` - ISO timestamp  
- `level` - Log level
- `message` - Human-readable message
- `userId` - User ID (when available)
- `sessionId` - Session ID
- `meta` - Additional structured data

## Migration Guide

### Replacing Console Logging

**Before:**
```typescript
console.error('User not found:', error);
```

**After:**
```typescript
import { logger } from '@/lib/logging';

logger.error('User not found', {
  userId: userId,
  operation: 'findUser'
}, error);
```

### Replacing Error Messages

**Before:**
```typescript
setError('Something went wrong');
```

**After:**
```typescript
import { getErrorMessage } from '@/ui/errors';

setError(getErrorMessage('server_error'));
```

### Updating API Routes

**Before:**
```typescript
return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
```

**After:**
```typescript
import { CommonErrors } from '@/lib/errors';

return NextResponse.json(
  CommonErrors.validationError(traceId),
  { status: 400, headers: { 'X-Trace-Id': traceId } }
);
```

## Best Practices

### 1. Always Use Trace IDs
```typescript
// Generate trace ID early in client requests
const traceId = crypto.randomUUID();
const res = await apiFetchClient('/api/endpoint', {
  headers: { 'X-Trace-Id': traceId }
});
```

### 2. Log User Actions
```typescript
logger.userAction('profile_updated', {
  userId,
  fieldsChanged: ['name', 'email']
});
```

### 3. Log Database Operations
```typescript
const startTime = Date.now();
const result = await db.query(sql);
const duration = Date.now() - startTime;

logger.dbOperation('SELECT', 'users', duration, {
  traceId,
  recordsFound: result.length
});
```

### 4. Handle Errors Consistently
```typescript
try {
  // Operation
} catch (error) {
  logger.error('Operation failed', {
    operation: 'specificOperation',
    userId,
    traceId
  }, error);
  
  return CommonErrors.serverError(traceId);
}
```

### 5. Never Log Sensitive Data
The system automatically redacts common sensitive fields, but be mindful:

```typescript
// ❌ Don't log raw user data
logger.info('User data', { userData: user });

// ✅ Log sanitized information
logger.info('User profile updated', {
  userId,
  fieldsUpdated: Object.keys(updateData)
});
```

## Testing

### Log Testing
```typescript
import { logger } from '@/lib/logging';

// Test different log levels in development
if (process.env.NODE_ENV === 'development') {
  logger.debug('Debug info', { test: true });
  logger.info('Info message', { test: true });
  logger.warn('Warning', { test: true });
  logger.error('Error', { test: true }, new Error('Test'));
}
```

### Error Response Testing
```typescript
import { ErrorFactory, CommonErrors } from '@/lib/errors';

// Test error responses
const errorResponse = CommonErrors.invalidAccessCode('trace-123');
expect(errorResponse.ok).toBe(false);
expect(errorResponse.errorCode).toBe('invalid_code');
expect(errorResponse.traceId).toBe('trace-123');
```

## Monitoring and Debugging

### Finding Issues by Trace ID
When a user reports an issue, ask for:
1. **Time** when the issue occurred
2. **Action** they were trying to perform
3. **Error message** they saw

Then search logs by:
```bash
# Search for trace ID in logs
grep "abc-123" application.log

# Search for user ID
grep "userId.*user-456" application.log
```

### Common Log Queries
```bash
# Find all errors in the last hour
grep '"level":"error"' application.log | grep $(date -d '1 hour ago' '+%Y-%m-%d')

# Find specific operation failures
grep '"operation":"profile_update"' application.log | grep '"level":"error"'

# Find slow database operations
grep '"duration":[5-9][0-9][0-9][0-9]' application.log
```

## Configuration

### Environment Variables
```env
# Development: verbose logging
NODE_ENV=development

# Production: minimal client logging
NODE_ENV=production
```

### External Logging Services
To integrate with external services (Sentry, DataDog, etc.), modify the `sendToExternalLoggingService` method in `lib/logging/index.ts`.

## Files Structure

```
lib/
├── errors/
│   └── index.ts              # Centralized error definitions
├── logging/
│   ├── index.ts              # Core logging system
│   └── middleware.ts         # Request tracing middleware
├── ui/
│   └── errors.ts            # User-facing error messages
examples/
└── logging-usage.ts         # Usage examples
docs/
└── ERROR_HANDLING_AND_LOGGING.md  # This file
```