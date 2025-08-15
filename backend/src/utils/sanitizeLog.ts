// Utility to sanitize sensitive data from logs
export const sanitizeForLog = (data: unknown): unknown => {
  if (typeof data !== 'object' || data === null) {
    return data;
  }

  const sanitized = { ...data };
  
  // Remove sensitive fields
  const sensitiveFields = [
    'password',
    'email',
    'accessCode',
    'token',
    'authorization',
    'cookie',
    'x-csrf-token',
    'firstName',
    'lastName',
    'phone',
    'phoneNumber'
  ];

  const sanitizeObject = (obj: unknown): Record<string, unknown> => {
    if (typeof obj !== 'object' || obj === null) {
      return obj as Record<string, unknown>;
    }

    const result: Record<string, unknown> = {};
    
    for (const [key, value] of Object.entries(obj)) {
      const lowerKey = key.toLowerCase();
      
      if (sensitiveFields.some(field => lowerKey.includes(field))) {
        result[key] = '[REDACTED]';
      } else if (typeof value === 'object' && value !== null) {
        result[key] = sanitizeObject(value);
      } else {
        result[key] = value;
      }
    }
    
    return result;
  };

  return sanitizeObject(sanitized);
};

// Security-focused logger wrapper
export const secureLog = {
  info: (message: string, data?: unknown) => {
    if (data) {
      console.log(message, sanitizeForLog(data));
    } else {
      console.log(message);
    }
  },
  
  warn: (message: string, data?: unknown) => {
    if (data) {
      console.warn(message, sanitizeForLog(data));
    } else {
      console.warn(message);
    }
  },
  
  error: (message: string, data?: unknown) => {
    if (data) {
      console.error(message, sanitizeForLog(data));
    } else {
      console.error(message);
    }
  }
};