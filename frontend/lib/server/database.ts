import { createClient, SupabaseClient } from '@supabase/supabase-js';
import Database from 'better-sqlite3';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { envConfig } from './envConfig';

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
      city TEXT,
      bio TEXT,
      willing_to_relocate TEXT,
      prayer_frequency TEXT,
      hijab_view TEXT,
      education_level TEXT,
      smoking_view TEXT,
      has_children BOOLEAN,
      wants_children BOOLEAN,
      deen_rank INTEGER,
      family_rank INTEGER,
      career_rank INTEGER,
      financial_stability_rank INTEGER,
      lifestyle_rank INTEGER,
      is_complete BOOLEAN DEFAULT 0,
      completed_at DATETIME,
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
  const cfg = envConfig();
  // Prefer service role key on server to bypass RLS in API routes
  const supabaseUrl = cfg.supabaseUrl || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = cfg.serviceKey || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Only log in production or when Supabase is explicitly being used
  if (cfg.isProd || cfg.useSupabase) {
    console.log('🔍 Supabase Configuration Check:', {
      hasUrl: !!supabaseUrl,
      hasServiceKey: !!cfg.serviceKey,
      usingServiceKey: !!cfg.serviceKey,
      hasAnonKey: !!(process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      urlPrefix: supabaseUrl ? supabaseUrl.substring(0, 20) + '...' : 'missing'
    });
  }

  if (!supabaseUrl || !supabaseKey) {
    if (cfg.isProd || cfg.useSupabase) {
      console.warn('⚠️ Supabase credentials missing:', {
        SUPABASE_URL: !!supabaseUrl,
        SERVICE_ROLE_KEY: !!cfg.serviceKey,
        ANON_KEY: !!(process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
        NODE_ENV: process.env.NODE_ENV
      });
    }
    return null;
  }
  
  try {
    const client = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
    console.log(`✅ Supabase client created (${cfg.serviceKey ? 'service-role' : 'anon'})`);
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
    const cfg = envConfig();

    // Determine which database to use
    this.useSQLite = cfg.useSQLite;

    if (cfg.isProd && cfg.useSupabase) {
      console.log('🚀 Production environment detected - using Supabase');
      this.supabaseClient = getSupabaseConnection();
      if (!this.supabaseClient) {
        throw new Error('❌ Production requires Supabase configuration. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
      }
    } else {
      if (this.useSQLite) {
        try {
          this.sqliteDb = getSQLiteConnection();
          console.log('✅ Using SQLite database for local development');
        } catch (error) {
          console.error('❌ Failed to initialize SQLite:', error);
          // Fallback to Supabase if available
          this.supabaseClient = getSupabaseConnection();
          if (!this.supabaseClient) {
            throw new Error('Database initialization failed: Both SQLite and Supabase unavailable');
          }
          this.useSQLite = false;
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
          console.log('✅ Using Supabase database');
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

  // Helper method specifically for array results to fix type errors
  private formatSQLiteArrayResult<T>(data: T[] | null, error?: Error): DatabaseResult<T[]> {
    if (error) {
      return { data: [], error: { message: error.message } };
    }
    return { data: data || [], error: null };
  }

  // Map DB row to API Profile shape (partial support if columns missing)
  private mapProfileRow(row: any): any {
    if (!row) return null;
    const get = (a: any, b: any) => (a !== undefined ? a : b);
    return {
      id: String(get(row.id, row.id)),
      userId: String(get(row.user_id, row.userId)),
      firstName: get(row.first_name, row.firstName) ?? '',
      lastName: get(row.last_name, row.lastName) ?? '',
      age: get(row.age, row.age) ?? null,
      gender: get(row.gender, row.gender) ?? null,
      city: get(row.city, row.city) ?? '',
      bio: get(row.bio, row.bio) ?? '',
      willingToRelocate: get(row.willing_to_relocate, row.willingToRelocate) ?? null,
      prayerFrequency: get(row.prayer_frequency, row.prayerFrequency) ?? null,
      hijabView: get(row.hijab_view, row.hijabView) ?? null,
      educationLevel: get(row.education_level, row.educationLevel) ?? null,
      smokingView: get(row.smoking_view, row.smokingView) ?? null,
      hasChildren: get(row.has_children, row.hasChildren) ?? null,
      wantsChildren: get(row.wants_children, row.wantsChildren) ?? null,
      deenRank: get(row.deen_rank, row.deenRank) ?? null,
      familyRank: get(row.family_rank, row.familyRank) ?? null,
      careerRank: get(row.career_rank, row.careerRank) ?? null,
      financialStabilityRank: get(row.financial_stability_rank, row.financialStabilityRank) ?? null,
      lifestyleRank: get(row.lifestyle_rank, row.lifestyleRank) ?? null,
      isComplete: Boolean(get(row.is_complete, row.isComplete) ?? false),
      completedAt: get(row.completed_at, row.completedAt) ?? null,
      createdAt: get(row.created_at, row.createdAt) ?? null,
      updatedAt: get(row.updated_at, row.updatedAt) ?? null,
    };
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
    
    if (!this.supabaseClient) {
      return this.formatSQLiteResult(null, new Error('No database client available'));
    }

    // Try camelCase first, then snake_case only on explicit column errors
    try {
      let result = await this.supabaseClient
        .from('access_codes')
        .select(`
          id, code, isUsed,
          community_pools (id, name, location, description)
        `)
        .ilike('code', code)
        .eq('isUsed', false)
        .maybeSingle();

      if ((result as any).error) {
        // If isUsed column doesn't exist, try is_used
        if ((result as any).error.message?.includes('column') && (result as any).error.message?.includes('isUsed')) {
          result = await this.supabaseClient
            .from('access_codes')
            .select(`
              id, code, is_used,
              community_pools (id, name, location, description)
            `)
            .ilike('code', code)
            .eq('is_used', false)
            .maybeSingle();

          if ((result as any).error || !result.data) return result as any;

          // Normalize shape
          const data = result.data as any;
          return {
            data: {
              id: data.id,
              code: data.code,
              isUsed: data.is_used,
              community_pools: data.community_pools,
            },
            error: null,
          };
        }
        return result as any;
      }

      // Do not attempt snake_case fallback on no-data; simply return the result
      return result as any;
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
      // Try camelCase first
      let result = await this.supabaseClient
        .from('users')
        .insert({ email, communityPoolId })
        .select('id, email, communityPoolId')
        .maybeSingle();

      if ((result as any).error) {
        // If error mentions column not existing, try snake_case
        if ((result as any).error.message?.includes('column') && (result as any).error.message?.includes('communityPoolId')) {
          result = await this.supabaseClient
            .from('users')
            .insert({ email, community_pool_id: communityPoolId })
            .select('id, email, community_pool_id')
            .maybeSingle();

          if ((result as any).error || !result.data) return result as any;

          const data = result.data as any;
          return {
            data: { id: data.id, email: data.email, communityPoolId: data.community_pool_id },
            error: null,
          };
        }
        return result as any;
      }

      if (!result.data) {
        // No error but no data - try snake_case as fallback
        result = await this.supabaseClient
          .from('users')
          .insert({ email, community_pool_id: communityPoolId })
          .select('id, email, community_pool_id')
          .maybeSingle();

        if ((result as any).error || !result.data) return result as any;

        const data = result.data as any;
        return {
          data: { id: data.id, email: data.email, communityPoolId: data.community_pool_id },
          error: null,
        };
      }

      return result as any;
    } catch (error) {
      console.error('Supabase createUser error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  // Create a user with explicit ID (used to align Supabase Auth user ID with DB users.id)
  async createUserWithId(id: string | number, email: string, communityPoolId: number | string): Promise<DatabaseResult<any>> {
    // If using SQLite, fall back to createUser (SQLite ids are autoincrement integers)
    if (this.useSQLite && this.sqliteDb) {
      return this.createUser(email, communityPoolId);
    }

    if (!this.supabaseClient) {
      return this.formatSQLiteResult(null, new Error('No database client available'));
    }

    try {
      // Try camelCase first
      let result = await this.supabaseClient
        .from('users')
        .insert({ id, email, communityPoolId })
        .select('id, email, communityPoolId')
        .maybeSingle();

      if ((result as any).error) {
        // If error mentions column not existing, try snake_case
        const message: string = (result as any).error.message || '';
        if (message.includes('column') && message.includes('communityPoolId')) {
          result = await this.supabaseClient
            .from('users')
            .insert({ id, email, community_pool_id: communityPoolId })
            .select('id, email, community_pool_id')
            .maybeSingle();

          if ((result as any).error || !result.data) return result as any;

          const data = result.data as any;
          return {
            data: { id: data.id, email: data.email, communityPoolId: data.community_pool_id },
            error: null,
          };
        }
        // If duplicate key on id/email, treat as success by fetching existing
        if (/duplicate|unique/i.test(message)) {
          const existing = await this.supabaseClient
            .from('users')
            .select('id, email')
            .eq('id', id)
            .maybeSingle();
          return existing as any;
        }
        return result as any;
      }

      return result as any;
    } catch (error) {
      console.error('Supabase createUserWithId error:', error);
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
      // Only select id/email to avoid schema mismatch
      return await this.supabaseClient
        .from('users')
        .select('id, email')
        .eq('email', email)
        .maybeSingle();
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
      // Try camelCase first
      let result = await this.supabaseClient
        .from('access_codes')
        .update({ isUsed: true, usedAt: new Date().toISOString() })
        .eq('id', codeId)
        .eq('isUsed', false);

      if ((result as any).error) {
        // If error mentions column not existing, try snake_case
        if ((result as any).error.message?.includes('column') && 
            ((result as any).error.message?.includes('isUsed') || (result as any).error.message?.includes('usedAt'))) {
          result = await this.supabaseClient
            .from('access_codes')
            .update({ is_used: true, used_at: new Date().toISOString() })
            .eq('id', codeId)
            .eq('is_used', false);
        }
      }

      return result as any;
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
      // Try camelCase first
      let result = await this.supabaseClient
        .from('access_codes')
        .update({ isUsed: true, usedAt: new Date().toISOString() })
        .ilike('code', code)
        .eq('isUsed', false)
        .select(`
          id, code, isUsed,
          community_pools (id, name, location, description)
        `)
        .maybeSingle();

      if ((result as any).error) {
        // If error mentions column not existing, try snake_case
        if ((result as any).error.message?.includes('column') && 
            ((result as any).error.message?.includes('isUsed') || (result as any).error.message?.includes('usedAt'))) {
          result = await this.supabaseClient
            .from('access_codes')
            .update({ is_used: true, used_at: new Date().toISOString() })
            .ilike('code', code)
            .eq('is_used', false)
            .select(`
              id, code, is_used,
              community_pools (id, name, location, description)
            `)
            .maybeSingle();

          if ((result as any).error || !result.data) return result as any;

          const data = result.data as any;
          return {
            data: {
              id: data.id,
              code: data.code,
              isUsed: data.is_used,
              community_pools: data.community_pools,
            },
            error: null,
          };
        }
        return result as any;
      }

      // Do not attempt snake_case fallback on no-data; simply return the result
      return result as any;
    } catch (error) {
      console.error('Supabase claimAccessCode exception:', error);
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

  // Profile operations
  async getProfileByUserId(userId: string | number): Promise<DatabaseResult<any>> {
    if (this.useSQLite && this.sqliteDb) {
      try {
        const row = this.sqliteDb.prepare(`SELECT * FROM profiles WHERE user_id = ?`).get(userId);
        return this.formatSQLiteResult(row ? this.mapProfileRow(row) : null);
      } catch (error) {
        console.error('SQLite getProfileByUserId error:', error);
        return this.formatSQLiteResult(null, error as Error);
      }
    }

    if (!this.supabaseClient) {
      return this.formatSQLiteResult(null, new Error('No database client available'));
    }

    try {
      const { data, error } = await this.supabaseClient
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) return { data: null, error: { message: error.message } };
      return { data: data ? this.mapProfileRow(data) : null, error: null };
    } catch (error) {
      console.error('Supabase getProfileByUserId error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async upsertProfilePhase1(userId: string | number, payload: any): Promise<DatabaseResult<any>> {
    if (this.useSQLite && this.sqliteDb) {
      try {
        const exists = this.sqliteDb.prepare('SELECT id FROM profiles WHERE user_id = ?').get(userId) as any;
        if (!exists) {
          this.sqliteDb.prepare(`
            INSERT INTO profiles (user_id, first_name, last_name, age, gender, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))
          `).run(userId, payload.firstName ?? null, payload.lastName ?? null, payload.age ?? null, payload.gender ?? null);
        }
        this.sqliteDb.prepare(`
          UPDATE profiles SET
            first_name = COALESCE(?, first_name),
            last_name = COALESCE(?, last_name),
            age = COALESCE(?, age),
            gender = COALESCE(?, gender),
            city = COALESCE(?, city),
            bio = COALESCE(?, bio),
            willing_to_relocate = COALESCE(?, willing_to_relocate),
            prayer_frequency = COALESCE(?, prayer_frequency),
            hijab_view = COALESCE(?, hijab_view),
            education_level = COALESCE(?, education_level),
            smoking_view = COALESCE(?, smoking_view),
            has_children = COALESCE(?, has_children),
            wants_children = COALESCE(?, wants_children),
            updated_at = datetime('now')
          WHERE user_id = ?
        `).run(
          payload.firstName ?? null,
          payload.lastName ?? null,
          payload.age ?? null,
          payload.gender ?? null,
          payload.city ?? null,
          payload.bio ?? null,
          payload.willingToRelocate ?? null,
          payload.prayerFrequency ?? null,
          payload.hijabView ?? null,
          payload.educationLevel ?? null,
          payload.smokingView ?? null,
          payload.hasChildren ?? null,
          payload.wantsChildren ?? null,
          userId
        );
        const row = this.sqliteDb.prepare('SELECT * FROM profiles WHERE user_id = ?').get(userId);
        return this.formatSQLiteResult(this.mapProfileRow(row));
      } catch (error) {
        console.error('SQLite upsertProfilePhase1 error:', error);
        return this.formatSQLiteResult(null, error as Error);
      }
    }

    if (!this.supabaseClient) {
      return this.formatSQLiteResult(null, new Error('No database client available'));
    }

    try {
      const insertPayload = {
        user_id: userId,
        first_name: payload.firstName ?? null,
        last_name: payload.lastName ?? null,
        age: payload.age ?? null,
        gender: payload.gender ?? null,
        city: payload.city ?? null,
        bio: payload.bio ?? null,
        willing_to_relocate: payload.willingToRelocate ?? null,
        prayer_frequency: payload.prayerFrequency ?? null,
        hijab_view: payload.hijabView ?? null,
        education_level: payload.educationLevel ?? null,
        smoking_view: payload.smokingView ?? null,
        has_children: payload.hasChildren ?? null,
        wants_children: payload.wantsChildren ?? null,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await this.supabaseClient
        .from('profiles')
        .upsert(insertPayload, { onConflict: 'user_id' })
        .select('*')
        .maybeSingle();

      if (error) return { data: null, error: { message: error.message } };
      return { data: data ? this.mapProfileRow(data) : null, error: null };
    } catch (error) {
      console.error('Supabase upsertProfilePhase1 error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async upsertProfilePhase2(userId: string | number, payload: any): Promise<DatabaseResult<any>> {
    if (this.useSQLite && this.sqliteDb) {
      try {
        const exists = this.sqliteDb.prepare('SELECT id FROM profiles WHERE user_id = ?').get(userId) as any;
        if (!exists) {
          this.sqliteDb.prepare(`
            INSERT INTO profiles (user_id, created_at, updated_at)
            VALUES (?, datetime('now'), datetime('now'))
          `).run(userId);
        }
        this.sqliteDb.prepare(`
          UPDATE profiles SET
            deen_rank = COALESCE(?, deen_rank),
            family_rank = COALESCE(?, family_rank),
            career_rank = COALESCE(?, career_rank),
            financial_stability_rank = COALESCE(?, financial_stability_rank),
            lifestyle_rank = COALESCE(?, lifestyle_rank),
            is_complete = 1,
            completed_at = datetime('now'),
            updated_at = datetime('now')
          WHERE user_id = ?
        `).run(
          payload.deenRank ?? null,
          payload.familyRank ?? null,
          payload.careerRank ?? null,
          payload.financialStabilityRank ?? null,
          payload.lifestyleRank ?? null,
          userId
        );
        const row = this.sqliteDb.prepare('SELECT * FROM profiles WHERE user_id = ?').get(userId);
        return this.formatSQLiteResult(this.mapProfileRow(row));
      } catch (error) {
        console.error('SQLite upsertProfilePhase2 error:', error);
        return this.formatSQLiteResult(null, error as Error);
      }
    }

    if (!this.supabaseClient) {
      return this.formatSQLiteResult(null, new Error('No database client available'));
    }

    try {
      const updatePayload = {
        deen_rank: payload.deenRank ?? null,
        family_rank: payload.familyRank ?? null,
        career_rank: payload.careerRank ?? null,
        financial_stability_rank: payload.financialStabilityRank ?? null,
        lifestyle_rank: payload.lifestyleRank ?? null,
        is_complete: true,
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await this.supabaseClient
        .from('profiles')
        .upsert({ user_id: userId, ...updatePayload }, { onConflict: 'user_id' })
        .select('*')
        .maybeSingle();

      if (error) return { data: null, error: { message: error.message } };
      return { data: data ? this.mapProfileRow(data) : null, error: null };
    } catch (error) {
      console.error('Supabase upsertProfilePhase2 error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  // Get users by community pool ID (helper for access code resumption)
  async getUsersByCommunityPool(poolId: number | string): Promise<DatabaseResult<any[]>> {
    if (this.useSQLite && this.sqliteDb) {
      try {
        const rows = this.sqliteDb.prepare(`
          SELECT id, email, community_pool_id, created_at, updated_at
          FROM users 
          WHERE community_pool_id = ?
        `).all(poolId);
        return this.formatSQLiteArrayResult(rows || []);
      } catch (error) {
        console.error('SQLite getUsersByCommunityPool error:', error);
        return this.formatSQLiteArrayResult(null, error as Error);
      }
    }

    if (!this.supabaseClient) {
      return this.formatSQLiteArrayResult(null, new Error('No database client available'));
    }

    try {
      const { data, error } = await this.supabaseClient
        .from('users')
        .select('id, email, community_pool_id, created_at, updated_at')
        .eq('community_pool_id', poolId);

      if (error) return { data: [], error: { message: error.message } };
      return { data: data || [], error: null };
    } catch (error) {
      console.error('Supabase getUsersByCommunityPool error:', error);
      return this.formatSQLiteArrayResult(null, error as Error);
    }
  }

  // Get users by access code (for incomplete profile resumption)
  async getUsersByAccessCode(accessCode: string): Promise<DatabaseResult<any[]>> {
    if (this.useSQLite && this.sqliteDb) {
      try {
        const rows = this.sqliteDb.prepare(`
          SELECT u.id, u.email, u.community_pool_id, u.created_at, u.updated_at
          FROM users u
          JOIN access_codes ac ON u.community_pool_id = ac.community_pool_id
          WHERE ac.code = ? AND ac.is_used = 1
        `).all(accessCode);
        return this.formatSQLiteArrayResult(rows || []);
      } catch (error) {
        console.error('SQLite getUsersByAccessCode error:', error);
        return this.formatSQLiteArrayResult(null, error as Error);
      }
    }

    if (!this.supabaseClient) {
      return this.formatSQLiteArrayResult(null, new Error('No database client available'));
    }

    try {
      // First get the access code and its community pool
      const { data: accessCodeData, error: codeError } = await this.supabaseClient
        .from('access_codes')
        .select('community_pool_id, is_used, isUsed')
        .ilike('code', accessCode)
        .single();

      if (codeError || !accessCodeData) {
        return { data: [], error: null };
      }

      // Check if the code is used (handle both snake_case and camelCase)
      const isUsed = accessCodeData.is_used || accessCodeData.isUsed;
      if (!isUsed) {
        return { data: [], error: null };
      }

      // Get users from that community pool
      const { data, error } = await this.supabaseClient
        .from('users')
        .select('id, email, community_pool_id, created_at, updated_at')
        .eq('community_pool_id', accessCodeData.community_pool_id);

      if (error) return { data: [], error: { message: error.message } };
      return { data: data || [], error: null };
    } catch (error) {
      console.error('Supabase getUsersByAccessCode error:', error);
      return this.formatSQLiteArrayResult(null, error as Error);
    }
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
