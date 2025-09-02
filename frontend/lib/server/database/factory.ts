import { DevelopmentDatabaseClient } from './development';
import { ProductionDatabaseClient } from './production';
import { IDatabaseClient } from './types';
import { envConfig } from '../envConfig';

export class DatabaseFactory {
  static createClient(): IDatabaseClient {
    // Priority 1: Check DB_BACKEND environment variable
    const dbBackend = process.env.DB_BACKEND?.toLowerCase();
    if (dbBackend === 'sqlite') {
      return new DevelopmentDatabaseClient();
    } else if (dbBackend === 'supabase') {
      return new ProductionDatabaseClient();
    }

    // Priority 2: Use existing environment configuration
    const cfg = envConfig();

    // Determine which database to use based on environment
    if (cfg.isProd && cfg.useSupabase) {
      return new ProductionDatabaseClient();
    } else if (cfg.useSQLite || (!cfg.useSupabase && !cfg.isProd)) {
      return new DevelopmentDatabaseClient();
    } else {
      // Fallback logic
      try {
        return new ProductionDatabaseClient();
      } catch (error) {
        return new DevelopmentDatabaseClient();
      }
    }
  }
}

// Create singleton instance
export const db = DatabaseFactory.createClient();

// Helper functions for backward compatibility
export const isDatabaseConfigured = (): boolean => {
  return true; // Always true since we have SQLite fallback
};

export const isSupabaseConfigured = (): boolean => {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return !!(url && key);
};

// For testing purposes
export const createTestDatabaseClient = (): IDatabaseClient => {
  return new DevelopmentDatabaseClient();
};
