/**
 * Logging Middleware for Request Tracing
 * 
 * This middleware handles trace ID propagation and request/response logging
 */

import { NextRequest, NextResponse } from 'next/server';
import { NextApiRequest, NextApiResponse } from 'next';
import { randomUUID } from 'crypto';
import { createRequestLogger, LogUtils } from './index';

// Middleware for App Router (app directory)
export function withAppRouterLogging<T>(
  handler: (req: NextRequest, context?: any) => Promise<NextResponse<T>>
) {
  return async (req: NextRequest, context?: any): Promise<NextResponse<T>> => {
    const startTime = Date.now();
    
    // Extract or generate trace ID
    const traceId = LogUtils.getTraceIdFromHeaders(
      Object.fromEntries(req.headers.entries())
    );
    
    // Create request logger
    const logger = createRequestLogger(traceId, randomUUID(), undefined, {
      method: req.method,
      url: req.url,
      userAgent: LogUtils.getUserAgent(Object.fromEntries(req.headers.entries())),
      ip: LogUtils.getClientIp(
        Object.fromEntries(req.headers.entries()),
        undefined
      ),
    });
    
    logger.info('Request started', {
      method: req.method,
      url: req.url,
    });
    
    try {
      // Call the handler
      const response = await handler(req, context);
      
      const duration = Date.now() - startTime;
      logger.info('Request completed', {
        method: req.method,
        url: req.url,
        status: response.status,
        duration
      });
      
      // Add trace ID to response headers
      response.headers.set('X-Trace-Id', traceId);
      
      return response;
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error('Request failed', { duration }, error as Error);
      
      // Create error response with trace ID
      const errorResponse = NextResponse.json(
        { 
          ok: false, 
          errorCode: 'server_error',
          message: 'Internal server error',
          traceId 
        } as any,
        { status: 500 }
      );
      
      errorResponse.headers.set('X-Trace-Id', traceId);
      return errorResponse;
    }
  };
}

// Middleware for Pages Router (pages/api)
export function withPagesRouterLogging(
  handler: (req: NextApiRequest, res: NextApiResponse) => Promise<void> | void
) {
  return async (req: NextApiRequest, res: NextApiResponse): Promise<void> => {
    const startTime = Date.now();
    
    // Extract or generate trace ID
    const traceId = LogUtils.getTraceIdFromHeaders(req.headers);
    
    // Create request logger
    const logger = createRequestLogger(traceId, randomUUID(), undefined, {
      method: req.method,
      url: req.url,
      userAgent: LogUtils.getUserAgent(req.headers),
      ip: LogUtils.getClientIp(req.headers, req.socket.remoteAddress),
    });
    
    logger.info('Request started', {
      method: req.method,
      url: req.url,
    });
    
    // Add trace ID to response headers
    res.setHeader('X-Trace-Id', traceId);
    
    // Attach logger to request for use in handlers
    (req as any).logger = logger;
    (req as any).traceId = traceId;
    
    // Override res.end to log response
    const originalEnd = res.end;
    res.end = function(chunk?: any) {
      const duration = Date.now() - startTime;
      logger.info('API request completed', {
        method: req.method || 'UNKNOWN',
        url: req.url || '',
        status: res.statusCode,
        duration
      });
      
      return (originalEnd as any).call(this, chunk);
    };
    
    try {
      await handler(req, res);
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error('Request failed', { duration }, error as Error);
      
      if (!res.headersSent) {
        res.status(500).json({
          ok: false,
          errorCode: 'server_error',
          message: 'Internal server error',
          traceId,
        });
      }
    }
  };
}

// Client-side request interceptor for traceId propagation
export function createClientLogger() {
  const traceId = randomUUID();
  
  return {
    traceId,
    
    // Add trace ID to fetch requests
    enhanceFetch: (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
      const headers = new Headers(init.headers);
      headers.set('X-Trace-Id', traceId);
      
      return fetch(input, {
        ...init,
        headers,
      });
    },
    
    // Add trace ID to apiFetch requests
    enhanceApiCall: (headers: Record<string, string> = {}): Record<string, string> => {
      return {
        ...headers,
        'X-Trace-Id': traceId,
      };
    },
  };
}

// Hook for React components to get trace ID
export function useTraceId(): string {
  // Generate a stable trace ID for the component lifecycle
  const traceId = typeof window !== 'undefined' 
    ? window.crypto?.randomUUID?.() || randomUUID()
    : randomUUID();
    
  return traceId;
}

// Extended Request types with logger
declare module 'next' {
  interface NextApiRequest {
    logger?: ReturnType<typeof createRequestLogger>;
    traceId?: string;
  }
}