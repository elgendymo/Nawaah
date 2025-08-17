import { DevelopmentDatabaseClient } from './development';
import { ProductionDatabaseClient } from './production';
import { IDatabaseClient } from './types';
import { envConfig } from '../envConfig';

export class DatabaseFactory {
  static createClient(): IDatabaseClient {
    const cfg = envConfig();

    // Determine which database to use based on environment
    if (cfg.isProd && cfg.useSupabase) {
      console.log('🚀 Production environment detected - using Supabase');
      return new ProductionDatabaseClient();
    } else if (cfg.useSQLite || (!cfg.useSupabase && !cfg.isProd)) {
      console.log('🔧 Development environment detected - using SQLite');
      return new DevelopmentDatabaseClient();
    } else {
      // Fallback logic
      try {
        console.log('🔄 Attempting Supabase connection...');
        return new ProductionDatabaseClient();
      } catch (error) {
        console.warn('⚠️ Supabase connection failed, falling back to SQLite');
        console.warn('Error:', error instanceof Error ? error.message : 'Unknown error');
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
  const key = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return !!(url && key);
};

// For testing purposes
export const createTestDatabaseClient = (): IDatabaseClient => {
  return new DevelopmentDatabaseClient();
};
