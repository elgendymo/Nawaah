import { z, ZodSchema } from 'zod';

interface JsonValidationError extends Error {
  statusCode: number;
  traceId?: string;
}

class ResponseValidationError extends Error implements JsonValidationError {
  constructor(
    message: string, 
    public statusCode: number = 400,
    public traceId?: string
  ) {
    super(message);
    this.name = 'ResponseValidationError';
  }
}

/**
 * Type-safe JSON parsing with Zod validation
 * Replaces unsafe 'as T' cast with runtime validation
 */
export async function json<T>(
  res: Response, 
  schema: ZodSchema<T>
): Promise<T> {
  const data = await res.json();
  const validation = schema.safeParse(data);
  
  if (!validation.success) {
    const traceId = res.headers.get('x-trace-id') || undefined;
    throw new ResponseValidationError(
      `JSON response validation failed: ${validation.error.message}`,
      400,
      traceId
    );
  }
  
  return validation.data;
}

/**
 * Legacy function for backward compatibility
 * @deprecated Use json<T>(res, schema) instead for type safety
 */
export async function jsonUnsafe<T>(res: Response): Promise<T> {
  return (await res.json()) as T;
}
