/**
 * Logging Middleware for Request Tracing
 * 
 * This middleware handles trace ID propagation and request/response logging
 */

import { NextRequest, NextResponse } from 'next/server';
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

export function useTraceId(): string {
  // Generate a stable trace ID for the component lifecycle
  const traceId = typeof window !== 'undefined' 
    ? window.crypto?.randomUUID?.() || randomUUID()
    : randomUUID();
    
  return traceId;
}