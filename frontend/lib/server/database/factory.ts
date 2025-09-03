// lib/server/database/factory.ts
import { DevelopmentDatabaseClient } from './development';
import { ProductionDatabaseClient } from './production';
import { IDatabaseClient } from './types';
import { logger } from '@/lib/logging';

type Backend = 'sqlite' | 'supabase';
function nodeEnv(): 'production' | 'development' | 'test' {
    const env = (process.env.NODE_ENV || 'development').toLowerCase();
    if (env === 'production') return 'production';
    if (env === 'test') return 'test';
    return 'development';
}

function detectBackend(): Backend | null {
    const override = process.env.DB_BACKEND?.toLowerCase();
    if (override === 'sqlite' || override === 'supabase') return override as Backend;
    return null;
}

function isSupabaseReady(): boolean {
    const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const svc = process.env.SUPABASE_SERVICE_ROLE_KEY; // must exist for writes
    return !!(url && svc);
}

function makeProdClient(): IDatabaseClient {
    // Hard fail in prod if Supabase isn’t fully configured
    if (!isSupabaseReady()) {
        const msg =
            '[DatabaseFactory] Missing Supabase config in production. ' +
            'Required: SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY.';
        logger.error('Database factory error', { message: msg });
        throw new Error(msg);
    }
    return new ProductionDatabaseClient();
}

function makeDevClient(): IDatabaseClient {
    // Prefer Supabase in dev if fully configured; else fall back to SQLite
    if (isSupabaseReady()) {
        logger.info('Database factory using Supabase in development', { reason: 'service_role_config_present' });
        return new ProductionDatabaseClient();
    }
    logger.info('Database factory using SQLite fallback', { reason: 'supabase_not_ready' });
    return new DevelopmentDatabaseClient();
}

export class DatabaseFactory {
    static createClient(): IDatabaseClient {
        const env = nodeEnv();
        const forced = detectBackend();

        // 1) Explicit override via DB_BACKEND takes precedence everywhere
        if (forced) {
            if (forced === 'supabase') {
                if (!isSupabaseReady()) {
                    const msg =
                        '[DatabaseFactory] DB_BACKEND=supabase but Supabase is not configured. ' +
                        'Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.';
                    logger.error('Database factory configuration error', { message: msg, backend: forced });
                    throw new Error(msg);
                }
                logger.info('Database factory using Supabase', { backend: forced, reason: 'explicit_backend_config' });
                return new ProductionDatabaseClient();
            } else {
                logger.info('Database factory using SQLite', { backend: forced, reason: 'explicit_backend_config' });
                return new DevelopmentDatabaseClient();
            }
        }

        // 2) In production, enforce Supabase with service role
        if (env === 'production') {
            return makeProdClient();
        }

        // 3) In non-prod, prefer Supabase if configured; else SQLite
        return makeDevClient();
    }
}

/**
 * Singleton (kept for backward compatibility).
 * If you need per-request lifecycle, prefer creating clients in handlers instead.
 */
export const db: IDatabaseClient = DatabaseFactory.createClient();

/** Lightweight capability flags */
export const isDatabaseConfigured = (): boolean => true; // Always true due to SQLite fallback in non-prod
export const isSupabaseConfigured = isSupabaseReady;

/** Deterministic dev client for tests */
export const createTestDatabaseClient = (): IDatabaseClient => new DevelopmentDatabaseClient();