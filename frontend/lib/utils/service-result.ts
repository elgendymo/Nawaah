/**
 * Centralized service result handling utility with enhanced type safety
 * Standardizes success and error result formatting across all services
 */

export interface ServiceError {
  message: string;
  code?: string;
  details?: Record<string, unknown>;
}

export interface ServiceResult<T = unknown> {
  data: T | null;
  error: ServiceError | null;
  success: boolean;
  timestamp: string;
}

export interface ServiceMetadata {
  operationId: string;
  version: string;
  environment: string;
  executionTime?: number;
}

export interface EnhancedServiceResult<T = unknown> extends ServiceResult<T> {
  metadata: ServiceMetadata;
}

/**
 * Base class for service result handling with type safety and consistency
 */
export class ServiceResultHandler {
  private readonly version: string;
  private readonly environment: string;

  constructor(version?: string, environment?: string) {
    this.version = version || process.env.npm_package_version || '1.0.0';
    this.environment = environment || process.env.NODE_ENV || 'development';
  }

  /**
   * Creates a successful service result
   */
  success<T>(data: T, operationId?: string, executionTime?: number): EnhancedServiceResult<T> {
    return {
      data,
      error: null,
      success: true,
      timestamp: new Date().toISOString(),
      metadata: {
        operationId: operationId || this.generateOperationId(),
        version: this.version,
        environment: this.environment,
        executionTime
      }
    };
  }

  /**
   * Creates an error service result
   */
  error<T = null>(
    message: string,
    code?: string,
    details?: Record<string, unknown>,
    operationId?: string,
    executionTime?: number
  ): EnhancedServiceResult<T> {
    return {
      data: null,
      error: {
        message,
        code,
        details
      },
      success: false,
      timestamp: new Date().toISOString(),
      metadata: {
        operationId: operationId || this.generateOperationId(),
        version: this.version,
        environment: this.environment,
        executionTime
      }
    };
  }

  /**
   * Wraps async operations with standardized error handling and timing
   */
  async wrapOperation<T>(
    operation: () => Promise<T>,
    operationName: string
  ): Promise<EnhancedServiceResult<T>> {
    const startTime = Date.now();
    const operationId = this.generateOperationId(operationName);

    try {
      const result = await operation();
      const executionTime = Date.now() - startTime;
      return this.success(result, operationId, executionTime);
    } catch (error) {
      const executionTime = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      const errorCode = error instanceof Error && 'code' in error ? String(error.code) : undefined;

      return this.error(
        errorMessage,
        errorCode,
        { originalError: String(error) },
        operationId,
        executionTime
      );
    }
  }

  /**
   * Converts database result format to enhanced service result
   */
  fromDatabaseResult<T>(
    dbResult: { data: T | null; error: { message: string } | null },
    operationId?: string,
    executionTime?: number
  ): EnhancedServiceResult<T | null> {
    if (dbResult.error) {
      return this.error(
        dbResult.error.message,
        'DATABASE_ERROR',
        undefined,
        operationId,
        executionTime
      );
    }

    return this.success(dbResult.data, operationId, executionTime);
  }

  /**
   * Type-safe validation wrapper
   */
  validateAndProcess<TInput, TOutput>(
    input: unknown,
    validator: (input: unknown) => input is TInput,
    processor: (input: TInput) => Promise<TOutput> | TOutput,
    operationName: string
  ): Promise<EnhancedServiceResult<TOutput>> {
    return this.wrapOperation(async () => {
      if (!validator(input)) {
        throw new Error(`Invalid input for operation: ${operationName}`);
      }
      return await processor(input);
    }, operationName);
  }

  private generateOperationId(operationName?: string): string {
    const timestamp = Date.now().toString(36);
    const randomPart = Math.random().toString(36).substring(2, 8);
    const prefix = operationName ? `${operationName}_` : '';
    return `${prefix}${timestamp}_${randomPart}`;
  }
}

/**
 * Singleton instance for application-wide use
 */
export const serviceResultHandler = new ServiceResultHandler();

/**
 * Type guards for service results
 */
export function isSuccessResult<T>(result: ServiceResult<T>): result is ServiceResult<T> & { success: true; data: T } {
  return result.success && result.data !== null;
}

export function isErrorResult<T>(result: ServiceResult<T>): result is ServiceResult<T> & { success: false; error: ServiceError } {
  return !result.success && result.error !== null;
}

/**
 * Utility types for enhanced type safety
 */
export type ServiceResultData<T> = T extends ServiceResult<infer U> ? U : never;

export interface TypedServiceResult<T> extends Omit<ServiceResult<T>, 'data'> {
  data: T;
}

export type PartialServicePayload<T> = Partial<T>;