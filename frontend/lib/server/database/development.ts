import Database from 'better-sqlite3';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { BaseDatabaseClient } from './base';
import { DatabaseResult, ProfileData, UserData } from './types';
import { 
  AccessCodeRow as DbAccessCodeRow, 
  UserRow,
  PartnerPreferencesRow,
} from '@/types/db';
import { AccessCodeRow } from './types';
import { genId } from '@/lib/uuid';
import { calculateProgress, getNextPhase } from './progressHelper';
import { ErrorMapper, DB_ERROR_CODES } from './errorCodes';
import { logger } from '@/lib/logging';

// Helper function to map from SQLite AccessCodeRow to interface expected by base class
function mapAccessCodeRow(dbRow: DbAccessCodeRow): AccessCodeRow {
  return {
    id: dbRow.id.toString(),
    code: dbRow.code,
    useCount: dbRow.use_count || 0,
    reusable: false, // SQLite version doesn't track reusable flag
    ownerUserId: dbRow.owner_user_id,
    revoked: false, // SQLite version doesn't track revoked flag
    expiresAt: null, // SQLite version doesn't track expiration
    lastUsedAt: dbRow.used_at,
    communityPoolId: dbRow.community_pool_id?.toString() || null,
    isUsed: !!dbRow.is_used
  };
}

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
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        community_pool_id INTEGER,
        is_active BOOLEAN DEFAULT 1,
        role TEXT DEFAULT 'SEEKER',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS access_codes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL CHECK (code = lower(code)),
        owner_user_id TEXT,
        is_used BOOLEAN DEFAULT 0,
        used_at DATETIME,
        use_count INTEGER DEFAULT 0,
        reusable BOOLEAN DEFAULT 0,
        revoked BOOLEAN DEFAULT 0,
        expires_at DATETIME,
        last_used_at DATETIME,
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
        id TEXT PRIMARY KEY,
        user_id TEXT UNIQUE NOT NULL,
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

      CREATE TABLE IF NOT EXISTS partner_preferences (
        id TEXT PRIMARY KEY,
        user_id TEXT UNIQUE NOT NULL,
        accept_cities TEXT,
        accept_relocate TEXT,
        accept_prayer TEXT,
        accept_education TEXT,
        accept_smoking TEXT,
        accept_has_children TEXT,
        accept_wants_children TEXT,
        age_min INTEGER,
        age_max INTEGER,
        importance_overrides TEXT,
        deal_breakers TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id)
      );

      CREATE TABLE IF NOT EXISTS matches (
        id TEXT PRIMARY KEY,
        seeker_id TEXT NOT NULL,
        candidate_id TEXT NOT NULL,
        match_round INTEGER DEFAULT 0,
        status TEXT DEFAULT 'PENDING_REVIEW',
        compatibility_score_pct REAL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS match_explanations (
        id TEXT PRIMARY KEY,
        match_id TEXT NOT NULL,
        explanation TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (match_id) REFERENCES matches (id)
      );

      CREATE TABLE IF NOT EXISTS match_history (
        id TEXT PRIMARY KEY,
        seeker_id TEXT NOT NULL,
        candidate_id TEXT NOT NULL,
        compatibility_score REAL,
        match_round INTEGER,
        reasons TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS match_rounds (
        seeker_id TEXT PRIMARY KEY,
        match_round INTEGER,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Run migrations for existing databases
    this.runMigrations(db);
    
    // Insert default data if tables are empty
    this.insertDefaultData(db);

    return db;
  }

  private runMigrations(db: Database.Database): void {
    try {
      // Check if matches table needs migration (missing new columns)
      const tableInfo = db.prepare("PRAGMA table_info(matches)").all() as any[];
      const hasMatchRound = tableInfo.some(col => col.name === 'match_round');
      const hasCompatibilityScore = tableInfo.some(col => col.name === 'compatibility_score_pct');
      const hasUpdatedAt = tableInfo.some(col => col.name === 'updated_at');
      
      if (!hasMatchRound || !hasCompatibilityScore || !hasUpdatedAt) {
        logger.info('🔧 Migrating matches table to add missing columns...');
        
        // Add missing columns with default values
        if (!hasMatchRound) {
          db.exec('ALTER TABLE matches ADD COLUMN match_round INTEGER DEFAULT 0');
        }
        if (!hasCompatibilityScore) {
          db.exec('ALTER TABLE matches ADD COLUMN compatibility_score_pct REAL DEFAULT 0');
        }
        if (!hasUpdatedAt) {
          db.exec('ALTER TABLE matches ADD COLUMN updated_at DATETIME DEFAULT NULL');
        }
        
        // Backfill existing records
        db.exec(`
          UPDATE matches 
          SET match_round = COALESCE(match_round, 0),
              compatibility_score_pct = COALESCE(compatibility_score_pct, 0),
              updated_at = COALESCE(updated_at, created_at)
          WHERE match_round IS NULL OR compatibility_score_pct IS NULL OR updated_at IS NULL
        `);
        
        logger.info('✅ Matches table migration completed');
      }
    } catch (error) {
      logger.warn('⚠️ Migration warning:', error);
    }
  }

  private insertDefaultData(db: Database.Database): void {
    try {
      logger.info('🌱 Seeding development data...');
      const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
      logger.info(`👥 Current user count: ${userCount.count}`);
      
      // Always seed access codes for development, regardless of user count
      const accessCodeCount = db.prepare('SELECT COUNT(*) as count FROM access_codes').get() as { count: number };
      logger.info(`🔑 Current access code count: ${accessCodeCount.count}`);
      
      if (accessCodeCount.count === 0) {
        logger.info('🏢 Inserting default community pool...');
        // Insert default community pool
        const insertPool = db.prepare(`
          INSERT OR IGNORE INTO community_pools (name, location, description) 
          VALUES (?, ?, ?)
        `);
        insertPool.run('Local Development Pool', 'Localhost', 'Development community for testing');

        logger.info('🔑 Inserting test access codes...');
        // Insert test access codes
        const insertCode = db.prepare(`
          INSERT OR IGNORE INTO access_codes (code, community_pool_id) 
          VALUES (?, ?)
        `);
        insertCode.run('dev123', 1);
        insertCode.run('test456', 1);
        insertCode.run('local789', 1);
        insertCode.run('welcome001', 1);
        insertCode.run('welcome002', 1);
        
        // Verify insertion
        const newCodeCount = db.prepare('SELECT COUNT(*) as count FROM access_codes').get() as { count: number };
        logger.info(`✅ Successfully inserted ${newCodeCount.count} access codes`);
      } else {
        logger.info('📋 Access codes already exist, skipping seed');
      }
    } catch (error) {
      logger.error('❌ Error during data seeding:', undefined, error);
    }
  }

  /**
   * Type-safe helper to execute a prepared statement and get a single row
   */
  private getOne<T>(stmt: string, params: unknown[] = []): T | undefined {
    try {
      const prepared = this.sqliteDb.prepare(stmt);
      const result = prepared.get(...params);
      return result as T | undefined;
    } catch (err) {
      // Log error but don't throw - let calling code handle undefined
      return undefined;
    }
  }

  /**
   * Type-safe helper to execute a prepared statement and get multiple rows
   */
  private getMany<T>(stmt: string, params: unknown[] = []): T[] {
    try {
      const prepared = this.sqliteDb.prepare(stmt);
      const results = prepared.all(...params);
      return results as T[];
    } catch (err) {
      // Log error but return empty array to prevent iteration errors
      return [];
    }
  }

  /**
   * Safe JSON parsing with fallback
   */
  private parseJsonSafely<T>(jsonString: string | null, fallback: T): T {
    if (!jsonString) return fallback;
    try {
      const parsed = JSON.parse(jsonString);
      return parsed as T;
    } catch (err) {
      return fallback;
    }
  }

  /**
   * Type guard for error handling
   */
  private isError(error: unknown): error is Error {
    return error instanceof Error;
  }

  /**
   * Format error for logging with standardized codes
   */
  private formatError(error: unknown): Error {
    const code = ErrorMapper.mapSQLiteError(error);
    if (this.isError(error)) {
      const err = new Error(error.message);
      (err as any).code = code;
      return err;
    }
    if (typeof error === 'string') {
      const err = new Error(error);
      (err as any).code = code;
      return err;
    }
    const err = new Error('Unknown error occurred');
    (err as any).code = DB_ERROR_CODES.UNKNOWN_ERROR;
    return err;
  }

  async getAccessCode(code: string): Promise<DatabaseResult<AccessCodeRow | null>> {
    try {
      const normalized = code.trim().toLowerCase();
      
      // Use typed helper to get access code row - read only, don't modify
      const existing = this.getOne<DbAccessCodeRow>(`SELECT * FROM access_codes WHERE code = ?`, [normalized]);
      
      if (!existing) {
        return this.formatSQLiteResult<AccessCodeRow | null>(null, new Error('invalid_code'));
      }

      return this.formatSQLiteResult<AccessCodeRow>(mapAccessCodeRow(existing));
    } catch (error: unknown) {
      return this.formatSQLiteResult<AccessCodeRow | null>(null, this.formatError(error));
    }
  }

  async claimAccessCode(code: string, userId: string): Promise<DatabaseResult<AccessCodeRow>> {
    try {
      const normalized = code.trim().toLowerCase();
      const transaction = this.sqliteDb.transaction(() => {
        // Use typed helper to check existing access code
        const existing = this.getOne<DbAccessCodeRow>(`SELECT * FROM access_codes WHERE code = ?`, [normalized]);
        
        if (!existing || existing.revoked || (existing.expires_at && existing.expires_at < new Date().toISOString())) {
          throw new Error('invalid_code');
        }
        if (existing.is_used && (!userId || (existing.owner_user_id && existing.owner_user_id !== userId))) {
          throw new Error('code_already_used');
        }

        // Update and return the row using typed helper
        const updated = this.getOne<DbAccessCodeRow>(`
          UPDATE access_codes
          SET is_used = 1,
              reusable = 1,
              owner_user_id = COALESCE(owner_user_id, ?),
              used_at = COALESCE(used_at, datetime('now')),
              last_used_at = datetime('now'),
              use_count = use_count + 1
          WHERE code = ?
          RETURNING *
        `, [userId, normalized]);

        if (!updated) {
          throw new Error('failed_to_update_access_code');
        }
        
        return updated;
      });

      const result = transaction();
      return this.formatSQLiteResult<AccessCodeRow>(result ? mapAccessCodeRow(result) : null);
    } catch (error: unknown) {
      return this.formatSQLiteResult<AccessCodeRow>(null, this.formatError(error));
    }
  }

  async markAccessCodeAsUsed(code: string): Promise<DatabaseResult<any>> {
    try {
      const normalized = code.trim().toLowerCase();
      const stmt = this.sqliteDb.prepare(`
        UPDATE access_codes
        SET is_used = 1, used_at = datetime('now')
        WHERE code = ? AND is_used = 0
      `);
      const result = stmt.run(normalized);
      if (result.changes > 0) {
        return this.formatSQLiteResult({ success: true, changes: result.changes });
      }

      const existing = this.sqliteDb
        .prepare(`SELECT is_used FROM access_codes WHERE code = ?`)
        .get(normalized) as { is_used: number } | undefined;
      if (!existing) {
        return this.formatSQLiteResult(null, new Error('invalid_code'));
      }
      return this.formatSQLiteResult(null, new Error('code_already_used_complete'));
    } catch (error) {
      return this.formatSQLiteResult(null as any, error as Error);
    }
  }

  async createUser(email: string, communityPoolId: number | string, role: string = 'SEEKER'): Promise<DatabaseResult<any>> {
    try {
      const userId = genId();
      const stmt = this.sqliteDb.prepare(`
        INSERT INTO users (id, email, community_pool_id, role, created_at, updated_at)
        VALUES (?, ?, ?, ?, datetime('now'), datetime('now'))
      `);
      stmt.run(userId, email, communityPoolId, role);

      const user = this.getOne<UserRow>(`
        SELECT id, email, community_pool_id, role, is_active, created_at, updated_at 
        FROM users WHERE id = ?
      `, [userId]);

      if (user) {
        return this.formatSQLiteResult(user);
      }
      return this.formatSQLiteResult(null, new Error('Failed to create user'));
    } catch (error: unknown) {
      return this.formatSQLiteResult(null, this.formatError(error));
    }
  }

  async createUserWithId(id: string | number, email: string, communityPoolId: number | string, role: string = 'SEEKER'): Promise<DatabaseResult<any>> {
    try {
      const stmt = this.sqliteDb.prepare(`
        INSERT INTO users (id, email, community_pool_id, role, created_at, updated_at)
        VALUES (?, ?, ?, ?, datetime('now'), datetime('now'))
      `);
      stmt.run(id, email, communityPoolId, role);

      const user = this.getOne<UserRow>(`
        SELECT id, email, community_pool_id, role, is_active, created_at, updated_at 
        FROM users WHERE id = ?
      `, [id]);

      if (user) {
        return this.formatSQLiteResult(user);
      }
      return this.formatSQLiteResult(null, new Error('Failed to create user'));
    } catch (error: unknown) {
      return this.formatSQLiteResult(null, this.formatError(error));
    }
  }

  async getUserByEmail(email: string): Promise<DatabaseResult<UserRow | null>> {
    try {
      const result = this.getOne<UserRow>(`
        SELECT id, email, phone, community_pool_id, is_active, role, created_at, updated_at
        FROM users
        WHERE email = ?
      `, [email]);
      
      return this.formatSQLiteResult(result || null);
    } catch (error: unknown) {
      return this.formatSQLiteResult(null, this.formatError(error));
    }
  }

  async getUserById(id: string | number): Promise<DatabaseResult<any>> {
    try {
      const result = this.sqliteDb.prepare(`
        SELECT id, email, community_pool_id, is_active
        FROM users
        WHERE id = ?
      `).get(id) as any;
      const mapped = result
        ? {
            id: result.id,
            email: result.email,
            community_pool_id: result.community_pool_id,
            is_active: (result as any).is_active ?? 1,
          }
        : null;
      return this.formatSQLiteResult(mapped);
    } catch (error) {
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async getUsersByCommunityPool(poolId: number | string): Promise<DatabaseResult<UserRow[]>> {
    try {
      const rows = this.getMany<UserRow>(`
        SELECT id, email, phone, community_pool_id, is_active, role, created_at, updated_at
        FROM users
        WHERE community_pool_id = ?
      `, [poolId]);
      
      return this.formatSQLiteArrayResult(rows);
    } catch (error: unknown) {
      return this.formatSQLiteArrayResult([], this.formatError(error));
    }
  }

  async getUsersByAccessCode(accessCode: string): Promise<DatabaseResult<any[]>> {
    try {
      const normalized = accessCode.trim().toLowerCase();
      const accessRow = this.sqliteDb.prepare(`
        SELECT use_count, revoked, expires_at, community_pool_id
        FROM access_codes WHERE code = ?
      `).get(normalized) as any;

      if (!accessRow || accessRow.revoked || (accessRow.expires_at && accessRow.expires_at < new Date().toISOString())) {
        return this.formatSQLiteArrayResult(null, new Error('invalid_code'));
      }
      if (accessRow.use_count > 0) {
        return this.formatSQLiteArrayResult(null, new Error('code_already_used'));
      }

      const rows = this.sqliteDb.prepare(`
        SELECT id, email, community_pool_id, created_at, updated_at
        FROM users
        WHERE community_pool_id = ?
      `).all(accessRow.community_pool_id) as any[];

      const mapped = rows.map(r => ({
        id: r.id,
        email: r.email,
        communityPoolId: r.community_pool_id,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }));
      return this.formatSQLiteArrayResult(mapped);
    } catch (error) {
      return this.formatSQLiteArrayResult(null, error as Error);
    }
  }

  async upsertUserOnAuth(userId: string, email: string, communityPoolId?: string): Promise<DatabaseResult<UserData>> {
    try {
      const stmt = this.sqliteDb.prepare(`
        INSERT INTO users (id, email, community_pool_id, is_active, created_at, updated_at)
        VALUES (?, ?, ?, 1, datetime('now'), datetime('now'))
        ON CONFLICT(id) DO UPDATE SET email=excluded.email, community_pool_id=COALESCE(excluded.community_pool_id, users.community_pool_id), is_active=1, updated_at=datetime('now')
      `);
      stmt.run(userId, email, communityPoolId ?? null);
      const row = this.sqliteDb.prepare(`SELECT id, email, community_pool_id FROM users WHERE id = ?`).get(userId) as any;
      return this.formatSQLiteResult({ id: row.id, email: row.email, communityPoolId: row.community_pool_id });
    } catch (error) {
      return this.formatSQLiteResult(null as any, error as Error);
    }
  }

  async ensureProfileExists(userId: string): Promise<DatabaseResult<ProfileData>> {
    try {
      const row = this.sqliteDb.prepare(`SELECT id FROM profiles WHERE user_id = ?`).get(userId) as any;
      if (row) return this.formatSQLiteResult({ id: row.id, userId } as ProfileData);
      const profileId = genId();
      const insert = this.sqliteDb.prepare(`INSERT INTO profiles (id, user_id, first_name, is_complete) VALUES (?, ?, 'Unknown', 0)`);
      insert.run(profileId, userId);
      return this.formatSQLiteResult({ id: profileId, userId } as ProfileData);
    } catch (error) {
      return this.formatSQLiteResult(null as any, error as Error);
    }
  }

  async setUserActiveStatus(userId: string, isActive: boolean): Promise<DatabaseResult<{ isActive: boolean }>> {
    try {
      const stmt = this.sqliteDb.prepare(`UPDATE users SET is_active = ?, updated_at = datetime('now') WHERE id = ?`);
      stmt.run(isActive ? 1 : 0, userId);
      const row = this.sqliteDb.prepare(`SELECT is_active FROM users WHERE id = ?`).get(userId) as any;
      return this.formatSQLiteResult({ isActive: Boolean(row.is_active) });
    } catch (error) {
      return this.formatSQLiteResult(null as any, error as Error);
    }
  }

  async getProfileByUserId(userId: string | number): Promise<DatabaseResult<any>> {
    try {
      const row = this.sqliteDb.prepare(`SELECT * FROM profiles WHERE user_id = ?`).get(userId);
      return this.formatSQLiteResult(row ? this.mapProfileRow(row) : null);
    } catch (error) {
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
        const profileId = genId();
        this.sqliteDb.prepare(`
          INSERT INTO profiles (
            id, user_id, first_name, last_name, age, gender, city, bio,
            willing_to_relocate, prayer_frequency, hijab_view, education_level,
            smoking_view, has_children, wants_children,
            deen_rank, family_rank, career_rank, financial_stability_rank, lifestyle_rank,
            is_complete, created_at, updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 2, 3, 4, 5, 0, datetime('now'), datetime('now'))
        `).run(
          profileId,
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
        // Update existing profile - use the new values directly instead of COALESCE
        // This ensures the form data takes precedence over existing data
        this.sqliteDb.prepare(`
          UPDATE profiles SET
            first_name = ?,
            last_name = ?,
            age = ?,
            gender = ?,
            city = ?,
            bio = ?,
            willing_to_relocate = ?,
            prayer_frequency = ?,
            hijab_view = ?,
            education_level = ?,
            smoking_view = ?,
            has_children = ?,
            wants_children = ?,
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
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async upsertProfilePhase2(userId: string | number, payload: any): Promise<DatabaseResult<any>> {
    try {
      const exists = this.sqliteDb.prepare('SELECT id FROM profiles WHERE user_id = ?').get(userId) as any;
      if (!exists) {
        const profileId = genId();
        this.sqliteDb.prepare(`
          INSERT INTO profiles (id, user_id, created_at, updated_at)
          VALUES (?, ?, datetime('now'), datetime('now'))
        `).run(profileId, userId);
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

  async getPartnerPreferences(userId: string | number): Promise<DatabaseResult<PartnerPreferencesRow | null>> {
    try {
      const result = this.getOne<PartnerPreferencesRow>(`
        SELECT * FROM partner_preferences WHERE user_id = ?
      `, [userId]);

      if (!result) {
        return { data: null, error: null };
      }

      // Safe JSON parsing for all JSONB fields
      const preferences: PartnerPreferencesRow = {
        ...result,
        accept_cities: this.parseJsonSafely(result.accept_cities as string | null, null),
        accept_relocate: this.parseJsonSafely(result.accept_relocate as string | null, null),
        accept_prayer: this.parseJsonSafely(result.accept_prayer as string | null, null),
        accept_education: this.parseJsonSafely(result.accept_education as string | null, null),
        accept_smoking: this.parseJsonSafely(result.accept_smoking as string | null, null),
        accept_has_children: this.parseJsonSafely(result.accept_has_children as string | null, null),
        accept_wants_children: this.parseJsonSafely(result.accept_wants_children as string | null, null),
        importance_overrides: this.parseJsonSafely(result.importance_overrides as string | null, null),
        deal_breakers: this.parseJsonSafely(result.deal_breakers as string | null, null),
      };

      return this.formatSQLiteResult(preferences);
    } catch (error: unknown) {
      return this.formatSQLiteResult(null, this.formatError(error));
    }
  }

  async upsertPartnerPreferences(userId: string | number, payload: any): Promise<DatabaseResult<any>> {
    try {
      const exists = this.sqliteDb.prepare('SELECT id FROM partner_preferences WHERE user_id = ?').get(userId);
      
      if (exists) {
        // Update existing preferences
        this.sqliteDb.prepare(`
          UPDATE partner_preferences SET
            accept_cities = ?,
            accept_relocate = ?,
            accept_prayer = ?,
            accept_education = ?,
            accept_smoking = ?,
            accept_has_children = ?,
            accept_wants_children = ?,
            age_min = ?,
            age_max = ?,
            importance_overrides = ?,
            deal_breakers = ?,
            updated_at = datetime('now')
          WHERE user_id = ?
        `).run(
          payload.acceptCities ? JSON.stringify(payload.acceptCities) : null,
          payload.acceptRelocate ? JSON.stringify(payload.acceptRelocate) : null,
          payload.acceptPrayer ? JSON.stringify(payload.acceptPrayer) : null,
          payload.acceptEducation ? JSON.stringify(payload.acceptEducation) : null,
          payload.acceptSmoking ? JSON.stringify(payload.acceptSmoking) : null,
          payload.acceptHasChildren ? JSON.stringify(payload.acceptHasChildren) : null,
          payload.acceptWantsChildren ? JSON.stringify(payload.acceptWantsChildren) : null,
          payload.ageMin || null,
          payload.ageMax || null,
          payload.importanceOverrides ? JSON.stringify(payload.importanceOverrides) : null,
          payload.dealBreakers ? JSON.stringify(payload.dealBreakers) : null,
          userId
        );
      } else {
        // Insert new preferences
        const preferencesId = genId();
        this.sqliteDb.prepare(`
          INSERT INTO partner_preferences (
            id, user_id, accept_cities, accept_relocate, accept_prayer,
            accept_education, accept_smoking, accept_has_children,
            accept_wants_children, age_min, age_max,
            importance_overrides, deal_breakers,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
        `).run(
          preferencesId,
          userId,
          payload.acceptCities ? JSON.stringify(payload.acceptCities) : null,
          payload.acceptRelocate ? JSON.stringify(payload.acceptRelocate) : null,
          payload.acceptPrayer ? JSON.stringify(payload.acceptPrayer) : null,
          payload.acceptEducation ? JSON.stringify(payload.acceptEducation) : null,
          payload.acceptSmoking ? JSON.stringify(payload.acceptSmoking) : null,
          payload.acceptHasChildren ? JSON.stringify(payload.acceptHasChildren) : null,
          payload.acceptWantsChildren ? JSON.stringify(payload.acceptWantsChildren) : null,
          payload.ageMin || null,
          payload.ageMax || null,
          payload.importanceOverrides ? JSON.stringify(payload.importanceOverrides) : null,
          payload.dealBreakers ? JSON.stringify(payload.dealBreakers) : null
        );
      }

      const result = this.sqliteDb.prepare('SELECT * FROM partner_preferences WHERE user_id = ?').get(userId);
      return this.formatSQLiteResult(result);
    } catch (error) {
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async getMatchingCandidates(filters: { communityPoolId: string; seekerId: string; gender: string }): Promise<DatabaseResult<any[]>> {
    try {
      const stmt = this.sqliteDb.prepare(`
        SELECT p.*, u.id, u.is_active, u.community_pool_id
        FROM profiles p
        INNER JOIN users u ON p.user_id = u.id
        WHERE u.community_pool_id = ?
        AND u.is_active = 1
        AND p.is_complete = 1
        AND p.gender = ?
        AND p.user_id != ?
      `);
      
      const results = stmt.all(filters.communityPoolId, filters.gender, filters.seekerId);
      return this.formatSQLiteArrayResult(results);
    } catch (error) {
      return this.formatSQLiteArrayResult([], error as Error);
    }
  }

  async getProfileForMatching(userId: string): Promise<DatabaseResult<any>> {
    try {
      const result = this.sqliteDb.prepare('SELECT * FROM profiles WHERE user_id = ?').get(userId);
      return this.formatSQLiteResult(result);
    } catch (error) {
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async getCandidatePreferences(userIds: string[]): Promise<DatabaseResult<any[]>> {
    try {
      if (userIds.length === 0) {
        return { data: [], error: null };
      }
      
      const placeholders = userIds.map(() => '?').join(',');
      const stmt = this.sqliteDb.prepare(`SELECT * FROM partner_preferences WHERE user_id IN (${placeholders})`);
      const results = stmt.all(...userIds);
      return this.formatSQLiteArrayResult(results);
    } catch (error) {
      return this.formatSQLiteArrayResult([], error as Error);
    }
  }

  async insertMatchHistory(match: { id: string; seekerId: string; candidateId: string; matchRound: number; score: number; reasons: string; timestamp: string }): Promise<DatabaseResult<any>> {
    try {
      const stmt = this.sqliteDb.prepare(`
        INSERT INTO match_history (id, seeker_id, candidate_id, match_round, compatibility_score, reasons, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      
      const result = stmt.run(
        match.id,
        match.seekerId,
        match.candidateId,
        match.matchRound,
        match.score,
        match.reasons,
        match.timestamp
      );
      
      return this.formatSQLiteResult({ id: match.id, ...result });
    } catch (error) {
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async getMaxMatchRound(seekerId: string): Promise<DatabaseResult<number>> {
    try {
      const stmt = this.sqliteDb.prepare(`
        SELECT MAX(match_round) as max_round 
        FROM match_history 
        WHERE seeker_id = ?
      `);
      const result = stmt.get(seekerId) as any;
      return { data: result?.max_round || 0, error: null };
    } catch (error) {
      return { data: 0, error: { message: (error as Error).message } };
    }
  }

  async getUserCommunityPool(userId: string): Promise<DatabaseResult<string>> {
    try {
      const result = this.sqliteDb.prepare('SELECT community_pool_id FROM users WHERE id = ?').get(userId) as any;
      const communityPoolId = result?.community_pool_id;

      if (communityPoolId === null || communityPoolId === undefined) {
        return { data: null, error: { message: 'User community pool not found' } };
      }

      return this.formatSQLiteResult(String(communityPoolId));
    } catch (error) {
      return { data: null, error: { message: (error as Error).message } };
    }
  }

  async getCandidatePreferencesSingle(userId: string): Promise<DatabaseResult<any>> {
    try {
      const result = this.sqliteDb.prepare('SELECT * FROM partner_preferences WHERE user_id = ?').get(userId);
      return this.formatSQLiteResult(result);
    } catch (error) {
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async insertMatchRecord(match: any): Promise<DatabaseResult<any>> {
    try {
      const stmt = this.sqliteDb.prepare(`
        INSERT INTO matches (id, seeker_id, candidate_id, status, created_at)
        VALUES (?, ?, ?, ?, ?)
      `);
      const result = stmt.run(match.id, match.seeker_id, match.candidate_id, match.status, match.created_at);
      return this.formatSQLiteResult({ id: match.id, ...result });
    } catch (error) {
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async insertMatchExplanation(explanation: any): Promise<DatabaseResult<any>> {
    try {
      const stmt = this.sqliteDb.prepare(`
        INSERT INTO match_explanations (id, match_id, explanation, created_at)
        VALUES (?, ?, ?, ?)
      `);
      const result = stmt.run(explanation.id, explanation.match_id, explanation.explanation, explanation.created_at);
      return this.formatSQLiteResult({ id: explanation.id, ...result });
    } catch (error) {
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async updateMatchRound(seekerId: string, round: number): Promise<DatabaseResult<any>> {
    try {
      const stmt = this.sqliteDb.prepare(`
        INSERT OR REPLACE INTO match_rounds (seeker_id, match_round, updated_at)
        VALUES (?, ?, datetime('now'))
      `);
      const result = stmt.run(seekerId, round);
      return this.formatSQLiteResult({ seeker_id: seekerId, match_round: round, ...result });
    } catch (error) {
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async getAllCommunityPools(): Promise<DatabaseResult<any[]>> {
    try {
      const rows = this.sqliteDb.prepare(`SELECT id FROM community_pools`).all() as any[];
      const mapped = rows.map(r => ({ id: r.id }));
      return this.formatSQLiteArrayResult(mapped);
    } catch (error) {
      return this.formatSQLiteArrayResult([], error as Error);
    }
  }

  async getActiveSeekers(): Promise<DatabaseResult<any[]>> {
    try {
      const stmt = this.sqliteDb.prepare(`
        SELECT u.id, u.community_pool_id as communityPoolId
        FROM users u
        INNER JOIN profiles p ON u.id = p.user_id
        WHERE u.is_active = 1 AND p.is_complete = 1
      `);
      const results = stmt.all();
      return this.formatSQLiteArrayResult(results as any[]);
    } catch (error) {
      return this.formatSQLiteArrayResult([], error as Error);
    }
  }

  async getMatchesForSeeker(userId: string): Promise<DatabaseResult<any[]>> {
    try {
      const user = this.sqliteDb.prepare(`SELECT is_active FROM users WHERE id = ?`).get(userId) as any;
      if (!user || user.is_active === 0) {
        return this.formatSQLiteArrayResult([], new Error('account_suspended'));
      }
      const stmt = this.sqliteDb.prepare(`
        SELECT
          m.id,
          m.seeker_id,
          m.candidate_id,
          m.match_round,
          m.status,
          m.compatibility_score_pct,
          m.created_at,
          p.first_name,
          p.last_name,
          p.age,
          p.city,
          p.gender
        FROM matches m
        JOIN profiles p ON p.user_id = m.candidate_id
        WHERE m.seeker_id = ?
        ORDER BY m.match_round DESC, m.compatibility_score_pct DESC, m.created_at DESC
      `);
      const rows = stmt.all(userId) as any[];
      const mapped = rows.map(r => ({
        id: String(r.id),
        seekerId: String(r.seeker_id),
        candidateId: String(r.candidate_id),
        matchRound: r.match_round,
        status: r.status,
        compatibilityScorePct: r.compatibility_score_pct,
        createdAt: r.created_at,
        firstName: r.first_name,
        lastName: r.last_name,
        age: r.age,
        city: r.city,
        gender: r.gender,
      }));
      return this.formatSQLiteArrayResult(mapped);
    } catch (error) {
      return this.formatSQLiteArrayResult([], error as Error);
    }
  }

  async getMatchRoundInfo(userId: string): Promise<DatabaseResult<{ matchRound: number; lastRunAt: string | null }>> {
    try {
      const row = this.sqliteDb
        .prepare(`SELECT match_round, updated_at FROM match_rounds WHERE seeker_id = ?`)
        .get(userId) as any;
      const info = {
        matchRound: row?.match_round ? Number(row.match_round) : 0,
        lastRunAt: row?.updated_at ? String(row.updated_at) : null,
      };
      return this.formatSQLiteResult(info);
    } catch (error) {
      return this.formatSQLiteResult({ matchRound: 0, lastRunAt: null }, error as Error);
    }
  }

  async getMatchesForCurrentUser(token: string): Promise<any[]> {
    try {
      const userId = await this.userIdFromToken(token);
      const result = await this.getMatchesForSeeker(userId);
      return result.data || [];
    } catch (error) {
      return [];
    }
  }

  async verifyAccessCode(code: string): Promise<DatabaseResult<{ next: 'collect_contact' | 'phase1' | 'phase2' | 'dashboard'; authToken: string; progress: { contact: boolean; phase1: boolean; phase2: boolean }; userId: string; poolId?: string }>> {
    try {
      const normalized = code.trim().toLowerCase();
      const accessCodeRow = this.sqliteDb.prepare(`
        SELECT * FROM access_codes
        WHERE code = ?
      `).get(normalized) as DbAccessCodeRow | undefined;

      if (!accessCodeRow) {
        return { data: null as any, error: { message: 'invalid_code' } };
      }

      const authToken = await this.issueAuthTokenForCode(accessCodeRow);
      const userId = await this.userIdFromToken(authToken);

      let userEmail = '';
      try {
        const userRes = await this.getUserById(userId);
        userEmail = userRes.data?.email || '';
      } catch {}

      let profile = null as any;
      try {
        const profileRes = await this.getProfileByUserId(userId);
        profile = profileRes.data;
      } catch {}

      if (!profile) {
        try { await this.ensureProfileExists(userId); } catch {}
      }

      const progress = calculateProgress(userEmail, profile);
      const next = getNextPhase(progress);

      return {
        data: {
          next,
          authToken,
          progress,
          userId,
          poolId: accessCodeRow.community_pool_id ? String(accessCodeRow.community_pool_id) : undefined,
        },
        error: null,
      };
    } catch (err: unknown) {
      const msg = String(err) || '';
      if (msg.includes('invalid_code')) return { data: null as any, error: { message: 'invalid_code' } };
      if (msg.includes('code_already_used')) return { data: null as any, error: { message: 'code_already_used' } };
      return { data: null as any, error: { message: 'server_error' } };
    }
  }

  protected async issueAuthTokenForCode(row: any): Promise<string> {
    try {
      // Priority 1: Use existing owner_user_id if already set
      let userId = row?.owner_user_id;
      
      // Priority 2: Generate deterministic userId from hash if no owner_user_id
      if (!userId) {
        userId = this.generateDeterministicUserId(row?.code);
      }
      
      // Upsert user record (INSERT OR REPLACE for deterministic behavior)
      this.sqliteDb.prepare(`
        INSERT OR REPLACE INTO users (id, email, community_pool_id, created_at, updated_at)
        VALUES (?, ?, ?, datetime('now'), datetime('now'))
      `).run(
        userId,
        `temp-${(row?.code ?? 'unknown').toLowerCase()}@nawaah.local`,
        row?.community_pool_id || 1
      );
      
      // Bind access code to owner_user_id (update regardless of current value)
      this.sqliteDb.prepare(`
        UPDATE access_codes 
        SET owner_user_id = ? 
        WHERE code = ?
      `).run(userId, row?.code?.toLowerCase());
      
      return `nawaah_token:${userId}`;
      
    } catch (error) {
      throw new Error(`Failed to create user: ${error}`);
    }
  }

  private generateDeterministicUserId(accessCode: string): string {
    if (!accessCode) return genId();
    const hash = this.hashString(accessCode.toLowerCase());
    // Format as pseudo-UUID v4
    return [
      hash.substring(0, 8),
      hash.substring(8, 12), 
      '4' + hash.substring(13, 16),
      '8' + hash.substring(17, 20),
      hash.substring(20, 32),
    ].join('-');
  }

  private hashString(str: string): string {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = ((h << 5) - h) + str.charCodeAt(i);
      h |= 0;
    }
    const hex = Math.abs(h).toString(16);
    return (hex.padStart(32, '0')).slice(0, 32);
  }

  async userIdFromToken(token: string): Promise<string> {
    // Extract user ID from our simple token format
    if (token.startsWith('nawaah_token:')) {
      return token.replace('nawaah_token:', '');
    }
    // Fallback for invalid tokens
    throw new Error('Invalid or expired token');
  }

  async isUserActive(token: string): Promise<boolean> {
    try {
      const userId = await this.userIdFromToken(token);
      const user = this.sqliteDb.prepare(`SELECT is_active FROM users WHERE id = ?`).get(userId) as { is_active?: number } | undefined;
      return user ? (user.is_active === 1) : false;
    } catch (error) {
      return false;
    }
  }

  async getProfileStatus(userId: string | number): Promise<DatabaseResult<any>> {
    try {
      const profileResult = await this.getProfileByUserId(userId);
      
      if (profileResult.error) {
        return { data: { hasProfile: false, isComplete: false }, error: null };
      }
      
      const profile = profileResult.data;
      
      if (!profile) {
        return { data: { hasProfile: false, isComplete: false }, error: null };
      }
      
      // Check if profile is complete
      const isComplete = !!(
        profile.firstName && profile.lastName && profile.age && 
        profile.city && profile.gender && profile.deenRank && 
        profile.familyRank && profile.careerRank && 
        profile.financialStabilityRank && profile.lifestyleRank
      );
      
      return { data: { hasProfile: true, isComplete }, error: null };
    } catch (error) {
      return { data: null, error: { message: error instanceof Error ? error.message : 'Unknown error' } };
    }
  }

  async saveContactForCurrentUser({ token, email, phone }: { token: string; email: string; phone?: string }): Promise<DatabaseResult<any>> {
    try {
      const userId = await this.userIdFromToken(token);
      
      // Update user record with contact info (skip phone for now due to schema issues)
      this.sqliteDb.prepare(`
        UPDATE users 
        SET email = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(
        email?.trim().toLowerCase() || null,
        userId
      );
      
      // Mark the access code as used
      // For SQLite, we need to find the access code by community_pool_id since we don't track owner_user_id
      this.sqliteDb.prepare(`
        UPDATE access_codes 
        SET is_used = 1, used_at = datetime('now'), owner_user_id = ?
        WHERE community_pool_id = (SELECT community_pool_id FROM users WHERE id = ?)
        AND is_used = 0
      `).run(userId, userId);
      
      return { data: { success: true }, error: null };
    } catch (error) {
      return { data: null, error: { message: error instanceof Error ? error.message : 'Unknown error' } };
    }
  }

  async close(): Promise<void> {
    if (this.sqliteDb) {
      this.sqliteDb.close();
    }
  }
}
