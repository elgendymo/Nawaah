/**
 * Lightweight Logging System with TraceId Propagation
 * 
 * This module provides structured logging with trace ID propagation
 * from client → server → database for request tracking.
 */

import { randomUUID } from 'crypto';

export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
}

export interface LogContext {
  traceId: string;
  userId?: string;
  requestId?: string;
  sessionId?: string;
  userAgent?: string;
  ip?: string;
  method?: string;
  url?: string;
  statusCode?: number;
  duration?: number;
  meta?: Record<string, any>;
}

export interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  context: LogContext;
  error?: {
    name: string;
    message: string;
    stack?: string;
    code?: string;
  };
}

// Environment detection
const isProduction = process.env.NODE_ENV === 'production';
const isServer = typeof window === 'undefined';

class Logger {
  private sessionId: string;
  
  constructor() {
    this.sessionId = this.generateSessionId();
  }
  
  private generateSessionId(): string {
    if (isServer) {
      return randomUUID();
    }
    
    // Client-side: use sessionStorage for persistence across page reloads
    if (typeof window !== 'undefined' && window.sessionStorage) {
      let sessionId = sessionStorage.getItem('nawaah_session_id');
      if (!sessionId) {
        sessionId = randomUUID();
        sessionStorage.setItem('nawaah_session_id', sessionId);
      }
      return sessionId;
    }
    
    return randomUUID();
  }
  
  /**
   * Create a structured log entry
   */
  private createLogEntry(
    level: LogLevel,
    message: string,
    context: Partial<LogContext>,
    error?: Error
  ): LogEntry {
    const entry: LogEntry = {
      level,
      message,
      timestamp: new Date().toISOString(),
      context: {
        traceId: context.traceId || randomUUID(),
        sessionId: this.sessionId,
        ...context,
      },
    };
    
    if (error) {
      entry.error = {
        name: error.name,
        message: error.message,
        stack: error.stack,
        code: (error as any).code,
      };
    }
    
    return entry;
  }
  
  /**
   * Output log entry based on environment
   */
  private output(entry: LogEntry): void {
    if (isProduction && !isServer) {
      // In production client, only log errors and warnings
      if (entry.level !== LogLevel.ERROR && entry.level !== LogLevel.WARN) {
        return;
      }
    }
    
    const logString = JSON.stringify(entry);
    
    switch (entry.level) {
      case LogLevel.DEBUG:
        console.debug(logString);
        break;
      case LogLevel.INFO:
        console.log(logString);
        break;
      case LogLevel.WARN:
        console.warn(logString);
        break;
      case LogLevel.ERROR:
        console.error(logString);
        break;
    }
    
    // In production, could also send to external logging service
    if (isProduction && isServer && entry.level === LogLevel.ERROR) {
      this.sendToExternalLoggingService(entry);
    }
  }
  
  /**
   * Send critical logs to external service (implement as needed)
   */
  private sendToExternalLoggingService(entry: LogEntry): void {
    // Placeholder for external logging service integration
    // Could integrate with services like:
    // - Sentry for error tracking
    // - DataDog for application monitoring
    // - CloudWatch for AWS deployments
    // - Custom webhook endpoints
    
    // Example implementation:
    // try {
    //   fetch('/api/logs', {
    //     method: 'POST',
    //     headers: { 'Content-Type': 'application/json' },
    //     body: JSON.stringify(entry)
    //   }).catch(() => {}); // Don't fail if logging fails
    // } catch {}
  }
  
  /**
   * Create a child logger with inherited context
   */
  child(additionalContext: Partial<LogContext>): Logger {
    const childLogger = new Logger();
    childLogger.sessionId = this.sessionId;
    
    // Override logging methods to include additional context
    const originalOutput = childLogger.output.bind(childLogger);
    childLogger.output = (entry: LogEntry) => {
      entry.context = { ...additionalContext, ...entry.context };
      originalOutput(entry);
    };
    
    return childLogger;
  }
  
  /**
   * Debug level logging
   */
  debug(message: string, context: Partial<LogContext> = {}): void {
    const entry = this.createLogEntry(LogLevel.DEBUG, message, context);
    this.output(entry);
  }
  
  /**
   * Info level logging
   */
  info(message: string, context: Partial<LogContext> = {}): void {
    const entry = this.createLogEntry(LogLevel.INFO, message, context);
    this.output(entry);
  }
  
  /**
   * Warning level logging
   */
  warn(message: string, context: Partial<LogContext> = {}, error?: Error): void {
    const entry = this.createLogEntry(LogLevel.WARN, message, context, error);
    this.output(entry);
  }
  
  /**
   * Error level logging
   */
  error(message: string, context: Partial<LogContext> = {}, error?: Error): void {
    const entry = this.createLogEntry(LogLevel.ERROR, message, context, error);
    this.output(entry);
  }
  
  /**
   * Log API request/response
   */
  apiCall(
    method: string,
    url: string,
    statusCode: number,
    duration: number,
    context: Partial<LogContext> = {}
  ): void {
    const level = statusCode >= 400 ? LogLevel.ERROR : LogLevel.INFO;
    const message = `API ${method} ${url} ${statusCode}`;
    
    this.output(this.createLogEntry(level, message, {
      ...context,
      method,
      url,
      statusCode,
      duration,
    }));
  }
  
  /**
   * Log user action
   */
  userAction(
    action: string,
    context: Partial<LogContext> = {}
  ): void {
    this.info(`User action: ${action}`, {
      ...context,
      meta: { ...context.meta, action },
    });
  }
  
  /**
   * Log database operation
   */
  dbOperation(
    operation: string,
    table?: string,
    duration?: number,
    context: Partial<LogContext> = {}
  ): void {
    const message = table ? `DB ${operation} on ${table}` : `DB ${operation}`;
    
    this.debug(message, {
      ...context,
      duration,
      meta: { ...context.meta, operation, table },
    });
  }
}

// Create and export default logger instance
export const logger = new Logger();

// Create server-side logger with request context
export function createRequestLogger(
  traceId: string,
  requestId?: string,
  userId?: string,
  additionalContext?: Partial<LogContext>
): Logger {
  return logger.child({
    traceId,
    requestId,
    userId,
    ...additionalContext,
  });
}

// Utility functions for common logging scenarios
export const LogUtils = {
  /**
   * Extract trace ID from request headers
   */
  getTraceIdFromHeaders(headers: Record<string, string | string[] | undefined>): string {
    const traceId = headers['x-trace-id'] || headers['X-Trace-Id'];
    return Array.isArray(traceId) ? traceId[0] || randomUUID() : traceId || randomUUID();
  },
  
  /**
   * Extract user agent from request headers
   */
  getUserAgent(headers: Record<string, string | string[] | undefined>): string | undefined {
    const userAgent = headers['user-agent'] || headers['User-Agent'];
    return Array.isArray(userAgent) ? userAgent[0] : userAgent;
  },
  
  /**
   * Extract client IP from request
   */
  getClientIp(
    headers: Record<string, string | string[] | undefined>,
    remoteAddress?: string
  ): string | undefined {
    const forwarded = headers['x-forwarded-for'] || headers['X-Forwarded-For'];
    const forwardedIp = Array.isArray(forwarded) ? forwarded[0] : forwarded;
    
    if (forwardedIp) {
      // Take the first IP from the comma-separated list
      return forwardedIp.split(',')[0].trim();
    }
    
    return remoteAddress;
  },
  
  /**
   * Sanitize sensitive data before logging
   */
  sanitizeForLogging(data: Record<string, any>): Record<string, any> {
    const sensitiveFields = [
      'password', 'token', 'secret', 'key', 'authorization',
      'cookie', 'session', 'auth', 'email', 'phone'
    ];
    
    const sanitized: Record<string, any> = {};
    
    for (const [key, value] of Object.entries(data)) {
      const lowerKey = key.toLowerCase();
      const isSensitive = sensitiveFields.some(field => lowerKey.includes(field));
      
      if (isSensitive) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof value === 'object' && value !== null) {
        sanitized[key] = this.sanitizeForLogging(value);
      } else {
        sanitized[key] = value;
      }
    }
    
    return sanitized;
  },
};

// Export types for use in other modules (avoid conflicts)
export type { LogContext as LoggingContext, LogEntry as LoggingEntry };