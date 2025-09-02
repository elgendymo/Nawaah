import { NextResponse } from 'next/server';
import { db } from '@/lib/server/database';
import { genId } from '@/lib/uuid';
import { createRequestLogger, LogUtils } from '@/lib/logging';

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

        const health: Record<string, any> = {
            ok: true,
            status: 'healthy',
            traceId,
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            environment: process.env.NODE_ENV || 'development',
            version: process.env.npm_package_version || '1.0.0',
        };

        if (checkDb) {
            try {
                const dbHealth = await db.healthCheck();

                if (dbHealth.status === 'error') {
                    logger.error('health.check.db_error', { meta: dbHealth });

                    return NextResponse.json(
                        {
                            ...health,
                            ok: false,
                            status: 'unhealthy',
                            database: dbHealth.database || 'unknown',
                            error: dbHealth.message || 'Database connection failed',
                        },
                        {
                            status: 503,
                            headers: { 'Cache-Control': 'no-store', 'X-Trace-Id': traceId },
                        }
                    );
                }

                health.database = dbHealth.database || 'ok';
            } catch (err) {
                const errorMsg = err instanceof Error ? err.message : 'Unknown error';
                logger.error('health.check.db_exception', { meta: { error: errorMsg } });

                return NextResponse.json(
                    {
                        ...health,
                        ok: false,
                        status: 'unhealthy',
                        database: 'unknown',
                        error: 'Database health check failed',
                    },
                    {
                        status: 503,
                        headers: { 'Cache-Control': 'no-store', 'X-Trace-Id': traceId },
                    }
                );
            }
        }

        logger.info('health.check.success', { meta: health });

        return NextResponse.json(health, {
            headers: { 'Cache-Control': 'no-store', 'X-Trace-Id': traceId },
        });
    } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        logger.error('health.check.exception', { meta: { error: errorMsg } });

        return NextResponse.json(
            {
                ok: false,
                status: 'unhealthy',
                traceId,
                timestamp: new Date().toISOString(),
                error: 'Health check failed',
            },
            {
                status: 503,
                headers: { 'Cache-Control': 'no-store', 'X-Trace-Id': traceId },
            }
        );
    }
}