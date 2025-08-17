import Database from 'better-sqlite3';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { BaseDatabaseClient } from './base';
import { DatabaseResult, SQLiteAccessCodeResult, SQLiteUserResult } from './types';

export class DevelopmentDatabaseClient extends BaseDatabaseClient {
  private sqliteDb: Database.Database;

  constructor() {
    super();
    this.sqliteDb = this.initializeSQLiteConnection();
  }

  private initializeSQLiteConnection(): Database.Database {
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
    this.insertDefaultData(db);

    return db;
  }

  private insertDefaultData(db: Database.Database): void {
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
  }

  async getAccessCode(code: string): Promise<DatabaseResult<any>> {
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

  async claimAccessCode(code: string): Promise<DatabaseResult<any>> {
    try {
      // Use a transaction for atomic operation
      const transaction = this.sqliteDb.transaction(() => {
        // First, try to claim the code atomically
        const claimStmt = this.sqliteDb.prepare(`
          UPDATE access_codes 
          SET is_used = 1, used_at = datetime('now') 
          WHERE code = ? AND is_used = 0
        `);
        const claimResult = claimStmt.run(code);

        if (claimResult.changes === 0) {
          throw new Error('Access code not found or already used');
        }

        // Get the claimed code with community pool info
        const getStmt = this.sqliteDb.prepare(`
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

  async markAccessCodeAsUsed(codeId: number): Promise<DatabaseResult<any>> {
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

  async createUser(email: string, communityPoolId: number | string): Promise<DatabaseResult<any>> {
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

  async createUserWithId(id: string | number, email: string, communityPoolId: number | string): Promise<DatabaseResult<any>> {
    // SQLite uses autoincrement, so fall back to createUser
    return this.createUser(email, communityPoolId);
  }

  async getUserByEmail(email: string): Promise<DatabaseResult<any>> {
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

  async getUserById(id: string | number): Promise<DatabaseResult<any>> {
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

  async getUsersByCommunityPool(poolId: number | string): Promise<DatabaseResult<any[]>> {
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

  async getUsersByAccessCode(accessCode: string): Promise<DatabaseResult<any[]>> {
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

  async getProfileByUserId(userId: string | number): Promise<DatabaseResult<any>> {
    try {
      const row = this.sqliteDb.prepare(`SELECT * FROM profiles WHERE user_id = ?`).get(userId);
      return this.formatSQLiteResult(row ? this.mapProfileRow(row) : null);
    } catch (error) {
      console.error('SQLite getProfileByUserId error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async upsertProfilePhase1(userId: string | number, payload: any): Promise<DatabaseResult<any>> {
    try {
      // Convert string values to proper types before database operations
      const processedPayload = {
        firstName: payload.firstName ?? null,
        lastName: payload.lastName ?? null,
        age: payload.age ? (typeof payload.age === 'string' ? parseInt(payload.age, 10) : payload.age) : null,
        gender: payload.gender ?? null,
        city: payload.city ?? null,
        bio: payload.bio ?? null,
        willingToRelocate: payload.willingToRelocate ?? null,
        prayerFrequency: payload.prayerFrequency ?? null,
        hijabView: payload.hijabView ?? null,
        educationLevel: payload.educationLevel ?? null,
        smokingView: payload.smokingView ?? null,
        hasChildren: payload.hasChildren !== null ?
          (typeof payload.hasChildren === 'string' ?
            (payload.hasChildren === 'true' ? 1 : 0) :
            (payload.hasChildren ? 1 : 0)) : null,
        wantsChildren: payload.wantsChildren !== null ?
          (typeof payload.wantsChildren === 'string' ?
            (payload.wantsChildren === 'true' ? 1 : 0) :
            (payload.wantsChildren ? 1 : 0)) : null
      };

      const exists = this.sqliteDb.prepare('SELECT id FROM profiles WHERE user_id = ?').get(userId) as any;

      if (!exists) {
        // Insert new profile with default rankings
        this.sqliteDb.prepare(`
          INSERT INTO profiles (
            user_id, first_name, last_name, age, gender, city, bio,
            willing_to_relocate, prayer_frequency, hijab_view, education_level,
            smoking_view, has_children, wants_children,
            deen_rank, family_rank, career_rank, financial_stability_rank, lifestyle_rank,
            is_complete, created_at, updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 2, 3, 4, 5, 0, datetime('now'), datetime('now'))
        `).run(
          userId,
          processedPayload.firstName,
          processedPayload.lastName,
          processedPayload.age,
          processedPayload.gender,
          processedPayload.city,
          processedPayload.bio,
          processedPayload.willingToRelocate,
          processedPayload.prayerFrequency,
          processedPayload.hijabView,
          processedPayload.educationLevel,
          processedPayload.smokingView,
          processedPayload.hasChildren,
          processedPayload.wantsChildren
        );
      } else {
        // Update existing profile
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
          processedPayload.firstName,
          processedPayload.lastName,
          processedPayload.age,
          processedPayload.gender,
          processedPayload.city,
          processedPayload.bio,
          processedPayload.willingToRelocate,
          processedPayload.prayerFrequency,
          processedPayload.hijabView,
          processedPayload.educationLevel,
          processedPayload.smokingView,
          processedPayload.hasChildren,
          processedPayload.wantsChildren,
          userId
        );
      }

      const row = this.sqliteDb.prepare('SELECT * FROM profiles WHERE user_id = ?').get(userId);
      return this.formatSQLiteResult(this.mapProfileRow(row));
    } catch (error) {
      console.error('SQLite upsertProfilePhase1 error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async upsertProfilePhase2(userId: string | number, payload: any): Promise<DatabaseResult<any>> {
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

  async getCommunityPoolById(poolId: number | string): Promise<DatabaseResult<any>> {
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

  async healthCheck(): Promise<{ status: 'ok' | 'error', database: 'sqlite' | 'supabase', message?: string }> {
    try {
      this.sqliteDb.prepare('SELECT 1').get();
      return { status: 'ok', database: 'sqlite' };
    } catch (error) {
      return {
        status: 'error',
        database: 'sqlite',
        message: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async close(): Promise<void> {
    if (this.sqliteDb) {
      this.sqliteDb.close();
    }
  }
}
