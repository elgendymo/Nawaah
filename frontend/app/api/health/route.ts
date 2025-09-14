import { NextResponse } from 'next/server';
import { db } from '@/lib/server/database';
import { genId } from '@/lib/uuid';
import { createRequestLogger, LogUtils } from '@/lib/logging';
import { EnhancedHealthCheckResult } from '@/lib/types/service-types';
import os from 'os';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: Request): Promise<Response> {
    const headersObj = Object.fromEntries(req.headers.entries());
    const traceId = LogUtils.getTraceIdFromHeaders(headersObj) || genId();

    const logger = createRequestLogger(traceId, genId(), undefined, {
        method: 'GET',
        url: '/api/health',
        ip: LogUtils.getClientIp(headersObj),
        userAgent: LogUtils.getUserAgent(headersObj),
    });

    logger.info('health.check.start');

    try {
        const url = new URL(req.url);
        const checkDb = url.searchParams.get('check') === 'db';

        const health: EnhancedHealthCheckResult = {
            status: 'ok',
            database: 'sqlite', // Will be updated based on actual check
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            environment: process.env.NODE_ENV || 'development',
            version: process.env.npm_package_version || '1.0.0',
            traceId,
            services: {
                database: {
                    status: 'healthy',
                    lastCheck: new Date().toISOString()
                },
                matching: {
                    status: 'healthy',
                    lastRun: 'N/A' // Could be populated from actual matching service status
                }
            },
            system: {
                memoryUsage: process.memoryUsage(),
                loadAverage: os.loadavg()
            }
        };

        if (checkDb) {
            try {
                const dbCheckStart = Date.now();
                const dbHealth = await db.healthCheck();
                const dbCheckTime = Date.now() - dbCheckStart;

                health.database = dbHealth.database;
                if (health.services) {
                    health.services.database = {
                        status: dbHealth.status === 'ok' ? 'healthy' : 'unhealthy',
                        responseTime: dbCheckTime,
                        lastCheck: new Date().toISOString()
                    };
                }

                if (dbHealth.status === 'error') {
                    health.status = 'error';
                    health.message = dbHealth.message || 'Database connection failed';

                    logger.error('health.check.db_error', { meta: dbHealth });

                    return NextResponse.json(
                        health,
                        {
                            status: 503,
                            headers: {
                                'Cache-Control': 'no-store',
                                'X-Trace-Id': traceId,
                                'X-Health-Check-Version': health.version,
                                'X-Environment': health.environment
                            },
                        }
                    );
                }
            } catch (err) {
                const errorMsg = err instanceof Error ? err.message : 'Unknown error';
                logger.error('health.check.db_exception', { meta: { error: errorMsg } });

                health.status = 'error';
                health.message = 'Database health check failed';
                if (health.services) {
                    health.services.database = {
                        status: 'unhealthy',
                        lastCheck: new Date().toISOString()
                    };
                }

                return NextResponse.json(
                    health,
                    {
                        status: 503,
                        headers: {
                            'Cache-Control': 'no-store',
                            'X-Trace-Id': traceId,
                            'X-Health-Check-Version': health.version,
                            'X-Environment': health.environment
                        },
                    }
                );
            }
        }

        logger.info('health.check.success', { meta: health });

        return NextResponse.json(health, {
            headers: {
                'Cache-Control': 'no-store',
                'X-Trace-Id': traceId,
                'X-Health-Check-Version': health.version,
                'X-Environment': health.environment,
                'X-Service-Uptime': health.uptime.toString()
            },
        });
    } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        logger.error('health.check.exception', { meta: { error: errorMsg } });

        const failedHealth: EnhancedHealthCheckResult = {
            status: 'error',
            database: 'sqlite',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            environment: process.env.NODE_ENV || 'development',
            version: process.env.npm_package_version || '1.0.0',
            traceId,
            message: 'Health check failed',
            services: {
                database: {
                    status: 'unhealthy',
                    lastCheck: new Date().toISOString()
                },
                matching: {
                    status: 'unhealthy'
                }
            },
            system: {
                memoryUsage: process.memoryUsage(),
                loadAverage: os.loadavg()
            }
        };

        return NextResponse.json(
            failedHealth,
            {
                status: 503,
                headers: {
                    'Cache-Control': 'no-store',
                    'X-Trace-Id': traceId,
                    'X-Health-Check-Version': failedHealth.version,
                    'X-Environment': failedHealth.environment
                },
            }
        );
    }
}