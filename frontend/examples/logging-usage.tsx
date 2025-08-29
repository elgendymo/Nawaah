/**
 * Examples of Centralized Error Handling and Logging Usage
 * 
 * This file demonstrates how to use the new centralized error handling
 * and structured logging system throughout the application.
 */

// ============================
// SERVER-SIDE API ROUTES
// ============================

import { NextRequest, NextResponse } from 'next/server';
import { NextApiRequest, NextApiResponse } from 'next';
import { createRequestLogger, LogUtils, withPagesRouterLogging } from '@/lib/logging';
import { ErrorFactory, ErrorCode, CommonErrors, isApiResponse } from '@/lib/errors';

// Example: App Router (app directory) with structured logging
export async function POST(req: NextRequest) {
  const traceId = LogUtils.getTraceIdFromHeaders(
    Object.fromEntries(req.headers.entries())
  );
  
  const logger = createRequestLogger(traceId, undefined, undefined, {
    method: 'POST',
    url: req.url,
    userAgent: LogUtils.getUserAgent(Object.fromEntries(req.headers.entries())),
    ip: LogUtils.getClientIp(Object.fromEntries(req.headers.entries())),
  });

  logger.info('Profile update started');

  try {
    // Parse and validate request
    const body = await req.json();
    
    // Business logic with structured logging
    logger.debug('Processing profile data', {
      fieldsProvided: Object.keys(body),
    });

    // Database operation with timing
    const startTime = Date.now();
    // const result = await db.updateProfile(userId, body);
    const duration = Date.now() - startTime;
    
    logger.dbOperation('UPDATE', 'profiles', duration);
    
    // Success response
    logger.info('Profile update successful', { duration });
    
    return NextResponse.json(
      ErrorFactory.createSuccessResponse({ success: true }, undefined, traceId),
      { headers: { 'X-Trace-Id': traceId } }
    );

  } catch (error) {
    // Error handling with structured logging
    logger.error('Profile update failed', {}, error as Error);
    
    return NextResponse.json(
      CommonErrors.serverError(traceId),
      { 
        status: 500,
        headers: { 'X-Trace-Id': traceId }
      }
    );
  }
}

// Example: Pages Router (pages/api) with middleware
export default withPagesRouterLogging(
  async (req: NextApiRequest, res: NextApiResponse) => {
    // Logger is automatically attached by middleware
    const logger = (req as any).logger;
    const traceId = (req as any).traceId;

    if (req.method !== 'POST') {
      logger.warn('Invalid method', { method: req.method });
      return res.status(405).json(
        ErrorFactory.createErrorResponse(ErrorCode.INVALID_INPUT, traceId, 'Method not allowed')
      );
    }

    try {
      // Your business logic here
      logger.info('Processing request');
      
      // Success
      res.status(200).json(
        ErrorFactory.createSuccessResponse({ message: 'Success' }, undefined, traceId)
      );

    } catch (error) {
      logger.error('Request processing failed', {}, error as Error);
      res.status(500).json(CommonErrors.serverError(traceId));
    }
  }
);

// ============================
// CLIENT-SIDE COMPONENTS
// ============================

import React, { useState } from 'react';
import { logger } from '@/lib/logging';
import { getErrorMessage } from '@/ui/errors';
import { apiFetchClient } from '@/lib/net/apiFetch.client';

export function ExampleForm() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (formData: any) => {
    setLoading(true);
    setError('');
    
    try {
      logger.userAction('form_submission_started', {
        formType: 'example_form'
      });

      const traceId = crypto.randomUUID();
      const res = await apiFetchClient('/api/example', {
        method: 'POST',
        body: formData,
        headers: {
          'X-Trace-Id': traceId,
        },
      });

      const json = await res.json();

      if (isApiResponse(json)) {
        if (json.ok) {
          logger.info('Form submission successful', {
            traceId: json.traceId
          });
          // Handle success
        } else {
          const errorMessage = getErrorMessage(json.errorCode ?? 'server_error');
          setError(errorMessage);
          logger.warn('Form submission failed', {
            errorCode: json.errorCode,
            traceId: json.traceId
          });
        }
      } else {
        // Fallback for non-standard responses
        setError(getErrorMessage('server_error'));
        logger.error('Invalid API response format');
      }

    } catch (error) {
      setError(getErrorMessage('network_error'));
      logger.error('Form submission network error', {}, error as Error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      handleSubmit({ /* form data */ });
    }}>
      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}
      
      <button type="submit" disabled={loading}>
        {loading ? 'Saving...' : 'Submit'}
      </button>
    </form>
  );
}

// ============================
// DATABASE OPERATIONS
// ============================

import { logger as dbLogger } from '@/lib/logging';

class ExampleDatabaseService {
  private logger = dbLogger.child({ service: 'database' });

  async findUser(userId: string, traceId?: string) {
    const startTime = Date.now();
    
    try {
      this.logger.debug('Finding user', {
        traceId,
        userId: userId.substring(0, 8) + '...' // Partial ID for privacy
      });

      // Database query here
      // const user = await db.query('SELECT * FROM users WHERE id = ?', [userId]);
      
      const duration = Date.now() - startTime;
      this.logger.dbOperation('SELECT', 'users', duration, { traceId });

      return { success: true, user: null };

    } catch (error) {
      const duration = Date.now() - startTime;
      this.logger.error('Database query failed', {
        traceId,
        duration,
        query: 'findUser'
      }, error as Error);
      
      throw error;
    }
  }
}

// ============================
// MIGRATION FROM OLD TO NEW
// ============================

// OLD WAY (Don't do this anymore)
function oldErrorHandling() {
  try {
    // Some operation
  } catch (error) {
    console.error('Something failed:', error); // Raw console.error
    throw new Error('Generic error message'); // No error codes
  }
}

// NEW WAY (Use this instead)
function newErrorHandling(traceId?: string) {
  const logger = createRequestLogger(traceId || crypto.randomUUID());
  
  try {
    logger.info('Operation started');
    // Some operation
    logger.info('Operation completed successfully');
  } catch (error) {
    logger.error('Operation failed', {
      operation: 'example_operation'
    }, error as Error);
    
    // Return structured error response
    return ErrorFactory.createErrorResponse(
      ErrorCode.SERVER_ERROR,
      traceId,
      'Operation could not be completed'
    );
  }
}

// ============================
// TESTING LOGGING
// ============================

// You can test the logging system in development
if (process.env.NODE_ENV === 'development') {
  // Test different log levels
  logger.debug('Debug message', { test: true });
  logger.info('Info message', { test: true });
  logger.warn('Warning message', { test: true });
  logger.error('Error message', { test: true }, new Error('Test error'));
  
  // Test API responses
  const successResponse = ErrorFactory.createSuccessResponse({ data: 'test' });
  const errorResponse = CommonErrors.invalidAccessCode();
  
  console.log('Success response:', successResponse);
  console.log('Error response:', errorResponse);
}