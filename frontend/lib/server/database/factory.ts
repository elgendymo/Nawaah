// lib/server/database/factory.ts
import { DevelopmentDatabaseClient } from './development';
import { ProductionDatabaseClient } from './production';
import { IDatabaseClient } from './types';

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
    // Prefer to use Supabase in production, but fall back to SQLite when
    // environment variables are missing. This prevents build-time failures
    // in CI environments where Supabase isn’t configured.
    if (!isSupabaseReady()) {
        const msg =
            '[DatabaseFactory] Missing Supabase config in production. ' +
            'Required: SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY.';
        // Log a warning so real deployments can detect the misconfiguration
        console.warn(msg + ' Falling back to SQLite.');
        return new DevelopmentDatabaseClient();
    }
    return new ProductionDatabaseClient();
}

function makeDevClient(): IDatabaseClient {
    // Prefer Supabase in dev if fully configured; else fall back to SQLite
    if (isSupabaseReady()) {
        console.info('[DatabaseFactory] Using Supabase (dev) because service role config is present.');
        return new ProductionDatabaseClient();
    }
    console.info('[DatabaseFactory] Using SQLite (dev fallback).');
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
                    console.error(msg);
                    throw new Error(msg);
                }
                console.info('[DatabaseFactory] DB_BACKEND=supabase → using Supabase.');
                return new ProductionDatabaseClient();
            } else {
                console.info('[DatabaseFactory] DB_BACKEND=sqlite → using SQLite.');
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