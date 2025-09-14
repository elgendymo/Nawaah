/**
 * Base service class providing common functionality for all services
 * Includes centralized result handling, logging, and type safety
 */

import { serviceResultHandler, EnhancedServiceResult } from '@/lib/utils/service-result';
import { logger } from '@/lib/logging';

export abstract class BaseService {
  protected readonly serviceName: string;
  protected readonly resultHandler = serviceResultHandler;

  constructor(serviceName: string) {
    this.serviceName = serviceName;
  }

  /**
   * Wraps service operations with consistent logging and error handling
   */
  protected async executeOperation<T>(
    operation: () => Promise<T>,
    operationName: string,
    context?: Record<string, unknown>
  ): Promise<EnhancedServiceResult<T>> {
    const fullOperationName = `${this.serviceName}.${operationName}`;

    logger.debug(`Starting operation: ${fullOperationName}`, context);

    const result = await this.resultHandler.wrapOperation(operation, fullOperationName);

    if (result.success) {
      logger.debug(`Operation completed successfully: ${fullOperationName}`, {
        ...context,
        executionTime: result.metadata.executionTime,
        operationId: result.metadata.operationId
      });
    } else {
      logger.error(`Operation failed: ${fullOperationName}`, {
        ...context,
        error: result.error?.message,
        operationId: result.metadata.operationId,
        executionTime: result.metadata.executionTime
      });
    }

    return result;
  }

  /**
   * Validates input and executes operation with type safety
   */
  protected async executeWithValidation<TInput, TOutput>(
    input: unknown,
    validator: (input: unknown) => input is TInput,
    processor: (input: TInput) => Promise<TOutput>,
    operationName: string,
    context?: Record<string, unknown>
  ): Promise<EnhancedServiceResult<TOutput>> {
    const fullOperationName = `${this.serviceName}.${operationName}`;

    return this.resultHandler.validateAndProcess(
      input,
      validator,
      processor,
      fullOperationName
    );
  }

  /**
   * Creates a standardized error result for the service
   */
  protected createError<T = null>(
    message: string,
    code?: string,
    details?: Record<string, unknown>
  ): EnhancedServiceResult<T> {
    return this.resultHandler.error(message, code, details);
  }

  /**
   * Creates a standardized success result for the service
   */
  protected createSuccess<T>(data: T): EnhancedServiceResult<T> {
    return this.resultHandler.success(data);
  }

  /**
   * Gets service health information - can be overridden by subclasses
   */
  public async getHealthInfo(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    lastOperation?: string;
    details?: Record<string, unknown>;
  }> {
    return {
      status: 'healthy',
      details: {
        serviceName: this.serviceName
      }
    };
  }

  /**
   * Converts database result to service result with proper typing
   */
  protected fromDatabaseResult<T>(
    dbResult: { data: T | null; error: { message: string } | null }
  ): EnhancedServiceResult<T | null> {
    return this.resultHandler.fromDatabaseResult(dbResult);
  }
}

/**
 * Interface for services that support batch operations
 */
export interface BatchCapableService<T, U> {
  processBatch(items: T[], options?: Record<string, unknown>): Promise<EnhancedServiceResult<U[]>>;
}

/**
 * Interface for services that support health checks
 */
export interface HealthCheckCapableService {
  getHealthInfo(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    lastOperation?: string;
    details?: Record<string, unknown>;
  }>;
}

/**
 * Mixin for adding retry capability to services
 */
export function withRetry<T extends new (...args: any[]) => BaseService>(
  Base: T,
  maxRetries: number = 3,
  retryDelay: number = 1000
) {
  return class extends Base {
    constructor(...args: any[]) {
      super(...args);
    }
    protected async executeWithRetry<TResult>(
      operation: () => Promise<TResult>,
      operationName: string,
      retries: number = maxRetries
    ): Promise<EnhancedServiceResult<TResult>> {
      let lastError: Error | null = null;

      for (let attempt = 1; attempt <= retries; attempt++) {
        try {
          const result = await operation();
          return this.createSuccess(result);
        } catch (error) {
          lastError = error instanceof Error ? error : new Error(String(error));

          if (attempt === retries) {
            break;
          }

          logger.warn(`Operation ${operationName} failed, retrying (${attempt}/${retries})`, {
            error: lastError.message,
            attempt
          });

          await new Promise(resolve => setTimeout(resolve, retryDelay * attempt));
        }
      }

      return this.createError(
        `Operation failed after ${retries} attempts: ${lastError?.message}`,
        'RETRY_EXHAUSTED',
        { attempts: retries, lastError: lastError?.message }
      );
    }
  };
}