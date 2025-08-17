import { createClient, SupabaseClient } from '@supabase/supabase-js';
import Database from 'better-sqlite3';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';

// Enhanced type definitions
interface SQLiteAccessCodeResult {
  id: number;
  code: string;
  is_used: number; // SQLite uses 0/1 for boolean
  community_pool_id: number;
  community_pool_name: string;
  location: string;
  description: string;
}

interface SQLiteUserResult {
  id: number;
  email: string;
  community_pool_id: number;
}

interface SupabaseAccessCodeResult {
  id: string;
  code: string;
  isUsed: boolean;
  communityPoolId?: string;
  community_pools?: {
    id: string;
    name: string;
    location: string;
    description: string;
  };
}

interface SupabaseUserResult {
  id: string;
  email: string;
  communityPoolId?: string;
}

interface DatabaseResult<T> {
  data: T | null;
  error: { message: string } | null;
}

// SQLite Database configuration
const getSQLiteConnection = (): Database.Database => {
  const dbPath = process.env.DATABASE_PATH || './data/identifier.sqlite';
  const fullPath = join(process.cwd(), dbPath);
  
  // Ensure the data directory exists
  const dir = join(process.cwd(), 'data');
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  
  const db = new Database(fullPath);
  
  // Initialize basic tables for development
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      community_pool_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS access_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      is_used BOOLEAN DEFAULT FALSE,
      used_at DATETIME,
      community_pool_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS community_pools (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      location TEXT,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      first_name TEXT,
      last_name TEXT,
      age INTEGER,
      gender TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users (id)
    );
  `);

  // Insert default data if tables are empty
  try {
    const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
    if (userCount.count === 0) {
      // Insert default community pool
      const insertPool = db.prepare(`
        INSERT OR IGNORE INTO community_pools (name, location, description) 
        VALUES (?, ?, ?)
      `);
      insertPool.run('Local Development Pool', 'Localhost', 'Development community for testing');

      // Insert test access codes
      const insertCode = db.prepare(`
        INSERT OR IGNORE INTO access_codes (code, community_pool_id) 
        VALUES (?, ?)
      `);
      insertCode.run('DEV123', 1);
      insertCode.run('TEST456', 1);
      insertCode.run('LOCAL789', 1);
      insertCode.run('WELCOME001', 1);
      insertCode.run('WELCOME002', 1);
    }
  } catch (error) {
    console.warn('Error initializing default data:', error);
  }
  
  return db;
};

// Supabase configuration
const getSupabaseConnection = (): SupabaseClient | null => {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  
  // Only log in production or when Supabase is explicitly being used
  if (process.env.NODE_ENV === 'production' || process.env.FORCE_SUPABASE === 'true') {
    console.log('🔍 Supabase Configuration Check:', {
      hasUrl: !!supabaseUrl,
      hasKey: !!supabaseKey,
      urlPrefix: supabaseUrl ? supabaseUrl.substring(0, 20) + '...' : 'missing',
      keyPrefix: supabaseKey ? supabaseKey.substring(0, 10) + '...' : 'missing'
    });
  }

  // Only warn about missing credentials if we're actually trying to use Supabase
  if (!supabaseUrl || !supabaseKey) {
    if (process.env.NODE_ENV === 'production' || process.env.FORCE_SUPABASE === 'true') {
      console.warn('⚠️ Supabase credentials missing:', {
        SUPABASE_URL: !!supabaseUrl,
        SUPABASE_ANON_KEY: !!supabaseKey,
        NODE_ENV: process.env.NODE_ENV
      });
    }
    return null;
  }
  
  try {
    const client = createClient(supabaseUrl, supabaseKey);
    console.log('✅ Supabase client created successfully');
    return client;
  } catch (error) {
    console.error('❌ Failed to initialize Supabase client:', error);
    return null;
  }
};

// Database interface that works with both SQLite and Supabase
export class DatabaseClient {
  private sqliteDb?: Database.Database;
  private supabaseClient?: SupabaseClient | null;
  private useSQLite: boolean;

  constructor() {
    // Determine which database to use - Force SQLite in development when configured
    const isProduction = process.env.NODE_ENV === 'production';
    const forceSupabase = process.env.FORCE_SUPABASE === 'true';
    const forceSQLite = process.env.FORCE_SQLITE === 'true';

    this.useSQLite = (!isProduction && !forceSupabase) && (
      forceSQLite ||
      process.env.USE_SQLITE === 'true' ||
      process.env.DISABLE_SUPABASE === 'true'
    );

    if (isProduction && !forceSupabase) {
      // In production, always try Supabase first
      console.log('🚀 Production environment detected - attempting Supabase connection');
      this.supabaseClient = getSupabaseConnection();

      if (!this.supabaseClient) {
        throw new Error('❌ Production requires Supabase configuration. Please set SUPABASE_URL and SUPABASE_ANON_KEY environment variables.');
      } else {
        console.log('✅ Using Supabase database for production');
      }
    } else {
      // Development: Use SQLite when configured
      if (this.useSQLite) {
        try {
          this.sqliteDb = getSQLiteConnection();
          console.log('✅ Using SQLite database for local development');
        } catch (error) {
          console.error('❌ Failed to initialize SQLite:', error);
          // In development, only try Supabase as fallback if not forcing SQLite
          if (!forceSQLite) {
            console.log('🔄 Attempting Supabase fallback in development...');
            this.supabaseClient = getSupabaseConnection();
            if (!this.supabaseClient) {
              throw new Error('Database initialization failed: Both SQLite and Supabase unavailable');
            }
            this.useSQLite = false;
          } else {
            throw new Error('SQLite database initialization failed and SQLite is forced');
          }
        }
      } else {
        this.supabaseClient = getSupabaseConnection();
        if (!this.supabaseClient) {
          console.warn('⚠️ Supabase not configured, falling back to SQLite');
          this.useSQLite = true;
          try {
            this.sqliteDb = getSQLiteConnection();
          } catch (error) {
            console.error('❌ Failed to initialize fallback SQLite:', error);
            throw new Error('Database initialization failed');
          }
        } else {
          console.log('✅ Using Supabase database for development');
        }
      }
    }
  }

  // Helper method to convert SQLite results to Supabase-like format
  private formatSQLiteResult<T>(data: T | null, error?: Error): DatabaseResult<T> {
    if (error) {
      return { data: null, error: { message: error.message } };
    }
    return { data, error: null };
  }

  // Helper method to convert SQLite boolean (0/1) to JavaScript boolean
  private convertSQLiteBooleans<T extends Record<string, any>>(obj: T): T {
    const converted = { ...obj };
    for (const [key, value] of Object.entries(converted)) {
      if (key.includes('is_') && typeof value === 'number') {
        (converted as any)[key] = Boolean(value);
      }
    }
    return converted;
  }

  // Access codes operations
  async getAccessCode(code: string): Promise<DatabaseResult<any>> {
    if (this.useSQLite && this.sqliteDb) {
      try {
        const result = this.sqliteDb.prepare(`
          SELECT ac.*, cp.name as community_pool_name, cp.location, cp.description
          FROM access_codes ac
          LEFT JOIN community_pools cp ON ac.community_pool_id = cp.id
          WHERE ac.code = ? AND ac.is_used = 0
        `).get(code) as SQLiteAccessCodeResult | undefined;

        if (result) {
          const formattedResult = {
            id: result.id,
            code: result.code,
            is_used: Boolean(result.is_used),
            community_pools: {
              id: result.community_pool_id,
              name: result.community_pool_name,
              location: result.location,
              description: result.description
            }
          };
          return this.formatSQLiteResult(formattedResult);
        }
        return this.formatSQLiteResult(null);
      } catch (error) {
        console.error('SQLite getAccessCode error:', error);
        return this.formatSQLiteResult(null, error as Error);
      }
    }
    
    // Supabase fallback
    if (!this.supabaseClient) {
      return this.formatSQLiteResult(null, new Error('No database client available'));
    }

    try {
      // Use the correct column name: isUsed (not is_used)
      const result = await this.supabaseClient
        .from('access_codes')
        .select(`
          id, code, isUsed,
          community_pools (id, name, location, description)
        `)
        .eq('code', code)
        .eq('isUsed', false)
        .single();

      return result;
    } catch (error) {
      console.error('Supabase getAccessCode error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  // User operations
  async createUser(email: string, communityPoolId: number | string): Promise<DatabaseResult<any>> {
    if (this.useSQLite && this.sqliteDb) {
      try {
        const stmt = this.sqliteDb.prepare(`
          INSERT INTO users (email, community_pool_id, created_at, updated_at) 
          VALUES (?, ?, datetime('now'), datetime('now'))
        `);
        const insertResult = stmt.run(email, communityPoolId);

        if (insertResult.lastInsertRowid) {
          const user = this.sqliteDb.prepare(`
            SELECT id, email, community_pool_id FROM users WHERE id = ?
          `).get(insertResult.lastInsertRowid) as SQLiteUserResult;

          return this.formatSQLiteResult(user);
        }
        return this.formatSQLiteResult(null, new Error('Failed to create user'));
      } catch (error) {
        console.error('SQLite createUser error:', error);
        return this.formatSQLiteResult(null, error as Error);
      }
    }
    
    if (!this.supabaseClient) {
      return this.formatSQLiteResult(null, new Error('No database client available'));
    }

    try {
      return await this.supabaseClient
        .from('users')
        .insert({ email, communityPoolId })
        .select('id, email, communityPoolId')
        .single();
    } catch (error) {
      console.error('Supabase createUser error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async getUserByEmail(email: string): Promise<DatabaseResult<any>> {
    if (this.useSQLite && this.sqliteDb) {
      try {
        const result = this.sqliteDb.prepare(`
          SELECT id, email, community_pool_id 
          FROM users 
          WHERE email = ?
        `).get(email) as SQLiteUserResult | undefined;
        return this.formatSQLiteResult(result || null);
      } catch (error) {
        console.error('SQLite getUserByEmail error:', error);
        return this.formatSQLiteResult(null, error as Error);
      }
    }
    
    if (!this.supabaseClient) {
      return this.formatSQLiteResult(null, new Error('No database client available'));
    }

    try {
      return await this.supabaseClient
        .from('users')
        .select('id, email, communityPoolId')
        .eq('email', email)
        .single();
    } catch (error) {
      console.error('Supabase getUserByEmail error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async getUserById(id: string | number): Promise<DatabaseResult<any>> {
    if (this.useSQLite && this.sqliteDb) {
      try {
        const result = this.sqliteDb.prepare(`
          SELECT id, email 
          FROM users 
          WHERE id = ?
        `).get(id) as Partial<SQLiteUserResult> | undefined;
        return this.formatSQLiteResult(result || null);
      } catch (error) {
        console.error('SQLite getUserById error:', error);
        return this.formatSQLiteResult(null, error as Error);
      }
    }
    
    if (!this.supabaseClient) {
      return this.formatSQLiteResult(null, new Error('No database client available'));
    }

    try {
      return await this.supabaseClient
        .from('users')
        .select('id, email')
        .eq('id', id)
        .single();
    } catch (error) {
      console.error('Supabase getUserById error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async markAccessCodeAsUsed(codeId: number): Promise<DatabaseResult<any>> {
    if (this.useSQLite && this.sqliteDb) {
      try {
        const stmt = this.sqliteDb.prepare(`
          UPDATE access_codes 
          SET is_used = 1, used_at = datetime('now') 
          WHERE id = ? AND is_used = 0
        `);
        const result = stmt.run(codeId);
        return this.formatSQLiteResult({
          success: result.changes > 0,
          changes: result.changes
        });
      } catch (error) {
        console.error('SQLite markAccessCodeAsUsed error:', error);
        return this.formatSQLiteResult(null, error as Error);
      }
    }
    
    if (!this.supabaseClient) {
      return this.formatSQLiteResult(null, new Error('No database client available'));
    }

    try {
      return await this.supabaseClient
        .from('access_codes')
        .update({ isUsed: true, usedAt: new Date().toISOString() })
        .eq('id', codeId)
        .eq('isUsed', false); // Only update if still unused
    } catch (error) {
      console.error('Supabase markAccessCodeAsUsed error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  // Atomic claim access code method to prevent race conditions
  async claimAccessCode(code: string): Promise<DatabaseResult<any>> {
    if (this.useSQLite && this.sqliteDb) {
      try {
        // Use a transaction for atomic operation
        const transaction = this.sqliteDb.transaction(() => {
          // First, try to claim the code atomically
          const claimStmt = this.sqliteDb!.prepare(`
            UPDATE access_codes 
            SET is_used = 1, used_at = datetime('now') 
            WHERE code = ? AND is_used = 0
          `);
          const claimResult = claimStmt.run(code);

          if (claimResult.changes === 0) {
            throw new Error('Access code not found or already used');
          }

          // Get the claimed code with community pool info
          const getStmt = this.sqliteDb!.prepare(`
            SELECT ac.*, cp.name as community_pool_name, cp.location, cp.description
            FROM access_codes ac
            LEFT JOIN community_pools cp ON ac.community_pool_id = cp.id
            WHERE ac.code = ?
          `);
          const result = getStmt.get(code) as SQLiteAccessCodeResult;

          return {
            id: result.id,
            code: result.code,
            is_used: Boolean(result.is_used),
            community_pools: {
              id: result.community_pool_id,
              name: result.community_pool_name,
              location: result.location,
              description: result.description
            }
          };
        });

        const result = transaction();
        return this.formatSQLiteResult(result);
      } catch (error) {
        console.error('SQLite claimAccessCode error:', error);
        return this.formatSQLiteResult(null, error as Error);
      }
    }

    if (!this.supabaseClient) {
      return this.formatSQLiteResult(null, new Error('No database client available'));
    }

    try {
      // For Supabase, use update with condition and return the updated row
      const { data, error } = await this.supabaseClient
        .from('access_codes')
        .update({ isUsed: true, usedAt: new Date().toISOString() })
        .eq('code', code)
        .eq('isUsed', false)
        .select(`
          id, code, isUsed,
          community_pools (id, name, location, description)
        `)
        .single();

      if (error) {
        return { data: null, error };
      }

      return { data, error: null };
    } catch (error) {
      console.error('Supabase claimAccessCode error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  // Get community pool by ID
  async getCommunityPoolById(poolId: number | string): Promise<DatabaseResult<any>> {
    if (this.useSQLite && this.sqliteDb) {
      try {
        const result = this.sqliteDb.prepare(`
          SELECT id, name, location, description
          FROM community_pools
          WHERE id = ?
        `).get(poolId);

        return this.formatSQLiteResult(result || null);
      } catch (error) {
        console.error('SQLite getCommunityPoolById error:', error);
        return this.formatSQLiteResult(null, error as Error);
      }
    }

    if (!this.supabaseClient) {
      return this.formatSQLiteResult(null, new Error('No database client available'));
    }

    try {
      return await this.supabaseClient
        .from('community_pools')
        .select('id, name, location, description')
        .eq('id', poolId)
        .single();
    } catch (error) {
      console.error('Supabase getCommunityPoolById error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  // Health check method
  async healthCheck(): Promise<{ status: 'ok' | 'error', database: 'sqlite' | 'supabase', message?: string }> {
    try {
      if (this.useSQLite && this.sqliteDb) {
        // Test SQLite connection
        this.sqliteDb.prepare('SELECT 1').get();
        return { status: 'ok', database: 'sqlite' };
      }

      if (this.supabaseClient) {
        // Test Supabase connection
        const { error } = await this.supabaseClient.from('users').select('count').limit(1);
        if (error) {
          return { status: 'error', database: 'supabase', message: error.message };
        }
        return { status: 'ok', database: 'supabase' };
      }

      return { status: 'error', database: 'sqlite', message: 'No database client available' };
    } catch (error) {
      return {
        status: 'error',
        database: this.useSQLite ? 'sqlite' : 'supabase',
        message: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  // Close database connections
  async close(): Promise<void> {
    if (this.sqliteDb) {
      this.sqliteDb.close();
    }
    // Supabase client doesn't need explicit closing
  }
}

// Export singleton instance
export const db = new DatabaseClient();

// Helper functions
export const isSupabaseConfigured = (): boolean => {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return !!(url && key);
};

export const isDatabaseConfigured = (): boolean => {
  return true; // Always true since we have SQLite fallback
};

// For testing purposes
export const createTestDatabaseClient = (): DatabaseClient => {
  // Force SQLite for testing
  const originalEnv = process.env.USE_SQLITE;
  process.env.USE_SQLITE = 'true';
  const client = new DatabaseClient();
  process.env.USE_SQLITE = originalEnv;
  return client;
};
