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
    this.sessionId = randomUUID();
  }
  
  /**
   * Redact sensitive information in production
   */
  private redactSensitiveData(value: string, type: 'id' | 'email'): string {
    if (!isProduction) {
      return value;
    }
    
    if (type === 'id') {
      // Redact IDs to show only first 4 and last 4 characters
      if (value.length > 8) {
        return `${value.substring(0, 4)}...${value.substring(value.length - 4)}`;
      }
      return '[REDACTED_ID]';
    }
    
    if (type === 'email') {
      // Redact email to show only first character and domain
      const parts = value.split('@');
      if (parts.length === 2 && parts[0] && parts[1]) {
        const username = parts[0];
        const domain = parts[1];
        return `${username[0] || ''}***@${domain}`;
      }
      return '[REDACTED_EMAIL]';
    }
    
    return value;
  }
  
  /**
   * Sanitize log data for production
   */
  private sanitizeLogData(data: any): any {
    if (!isProduction || !data) {
      return data;
    }
    
    if (typeof data === 'string') {
      // Check if it looks like an email
      if (data.includes('@') && data.includes('.')) {
        return this.redactSensitiveData(data, 'email');
      }
      // Check if it looks like a UUID or ID
      if (data.match(/^[a-f0-9-]{32,}$/i)) {
        return this.redactSensitiveData(data, 'id');
      }
      return data;
    }
    
    if (Array.isArray(data)) {
      return data.map(item => this.sanitizeLogData(item));
    }
    
    if (typeof data === 'object' && data !== null) {
      const sanitized: Record<string, any> = {};
      
      for (const [key, value] of Object.entries(data)) {
        const lowerKey = key.toLowerCase();
        
        // Redact sensitive fields
        if (lowerKey.includes('password') || 
            lowerKey.includes('token') || 
            lowerKey.includes('secret') || 
            lowerKey.includes('key') || 
            lowerKey.includes('authorization') || 
            lowerKey.includes('cookie')) {
          sanitized[key] = '[REDACTED]';
        } else if (lowerKey.includes('email')) {
          sanitized[key] = typeof value === 'string' 
            ? this.redactSensitiveData(value, 'email')
            : this.sanitizeLogData(value);
        } else if (lowerKey.includes('id') || lowerKey === 'userid' || lowerKey === 'user_id') {
          sanitized[key] = typeof value === 'string'
            ? this.redactSensitiveData(value, 'id')
            : this.sanitizeLogData(value);
        } else {
          sanitized[key] = this.sanitizeLogData(value);
        }
      }
      
      return sanitized;
    }
    
    return data;
  }
  
  /**
   * Format log message with optional trace ID
   */
  private formatMessage(level: LogLevel, message: string, traceId?: string, data?: any): string {
    const timestamp = new Date().toISOString();
    const prefix = traceId ? `[${traceId}]` : '';
    const levelTag = `[${level.toUpperCase()}]`;
    
    if (isProduction) {
      // Production: structured JSON logging
      const logEntry = {
        timestamp,
        level,
        message,
        traceId,
        data: this.sanitizeLogData(data)
      };
      return JSON.stringify(logEntry);
    } else {
      // Development: human-readable format
      const dataStr = data ? ` ${JSON.stringify(this.sanitizeLogData(data), null, 2)}` : '';
      return `${timestamp} ${levelTag}${prefix} ${message}${dataStr}`;
    }
  }
  
  /**
   * Core logging method
   */
  private log(level: LogLevel, message: string, data?: any, error?: Error | unknown): void {
    // Skip logging in test environment unless explicitly enabled
    if (process.env.NODE_ENV === 'test' && !process.env.ENABLE_TEST_LOGGING) {
      return;
    }
    
    // Extract traceId from data if present
    const traceId = data?.traceId || data?.context?.traceId;
    
    // Format the message
    const formattedMessage = this.formatMessage(level, message, traceId, data);
    
    // Output based on level
    switch (level) {
      case LogLevel.ERROR:
        if (error) {
          if (isProduction) {
            // In production, sanitize error stack
            const sanitizedError = {
              name: error instanceof Error ? error.name : 'Error',
              message: error instanceof Error ? error.message : String(error),
              stack: error instanceof Error ? error.stack?.split('\n').slice(0, 5).join('\n') : undefined
            };
          } else {
          }
        }
        break;
      case LogLevel.WARN:
        break;
      case LogLevel.DEBUG:
        if (!isProduction) {
        }
        break;
      case LogLevel.INFO:
      default:
        break;
    }
  }
  
  /**
   * Public logging methods
   */
  public info(message: string, data?: any): void {
    this.log(LogLevel.INFO, message, data);
  }
  
  public warn(message: string, data?: any): void {
    this.log(LogLevel.WARN, message, data);
  }
  
  public error(message: string, data?: any, error?: Error | unknown): void {
    this.log(LogLevel.ERROR, message, data, error);
  }
  
  public debug(message: string, data?: any): void {
    this.log(LogLevel.DEBUG, message, data);
  }
  
  /**
   * Log user actions (client-side only)
   */
  public userAction(action: string, data?: any): void {
    if (!isServer) {
      this.info(`User Action: ${action}`, data);
    }
  }
}

// Create singleton logger instance
export const logger = new Logger();

// Create request-scoped logger with context
export function createRequestLogger(
  traceId: string,
  requestId?: string,
  userId?: string,
  additionalContext?: Partial<LogContext>
) {
  return {
    info: (message: string, data?: any, error?: Error) => {
      logger.info(message, {
        ...data,
        traceId,
        requestId,
        userId,
        ...additionalContext
      });
    },
    warn: (message: string, data?: any, error?: Error) => {
      logger.warn(message, {
        ...data,
        traceId,
        requestId,
        userId,
        ...additionalContext
      });
    },
    error: (message: string, data?: any, error?: Error | unknown) => {
      logger.error(message, {
        ...data,
        traceId,
        requestId,
        userId,
        ...additionalContext
      }, error);
    },
    debug: (message: string, data?: any) => {
      logger.debug(message, {
        ...data,
        traceId,
        requestId,
        userId,
        ...additionalContext
      });
    }
  };
}

// Utility functions for common logging patterns
export const LogUtils = {
  /**
   * Generate a new trace ID
   */
  generateTraceId(): string {
    return randomUUID();
  },
  
  /**
   * Extract trace ID from headers
   */
  getTraceIdFromHeaders(headers: Record<string, string | string[] | undefined>): string {
    const traceId = headers['x-trace-id'] || headers['X-Trace-Id'];
    
    if (Array.isArray(traceId)) {
      return traceId[0] || randomUUID();
    }
    
    return traceId || randomUUID();
  },
  
  /**
   * Extract user agent from headers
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
      return forwardedIp.split(',')[0]?.trim();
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
        sanitized[key] = LogUtils.sanitizeForLogging(value);
      } else {
        sanitized[key] = value;
      }
    }
    
    return sanitized;
  },
};

// Export types for use in other modules (avoid conflicts)
export type { LogContext as LoggingContext, LogEntry as LoggingEntry };