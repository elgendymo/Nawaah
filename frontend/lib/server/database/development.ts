import Database from 'better-sqlite3';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { BaseDatabaseClient } from './base';
import { DatabaseResult, ProfileData, UserData, AccessCodeRow } from './types';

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

      CREATE TABLE IF NOT EXISTS partner_preferences (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER UNIQUE NOT NULL,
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
        status TEXT DEFAULT 'PENDING_REVIEW',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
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
        insertCode.run('dev123', 1);
        insertCode.run('test456', 1);
        insertCode.run('local789', 1);
        insertCode.run('welcome001', 1);
        insertCode.run('welcome002', 1);
      }
    } catch (error) {
      console.warn('Error initializing default data:', error);
    }
  }

  async getAccessCode(code: string): Promise<DatabaseResult<AccessCodeRow | null>> {
    try {
      const normalized = code.trim().toLowerCase();
      const existing = this.sqliteDb.prepare(`SELECT * FROM access_codes WHERE code = ?`).get(normalized) as any;
      if (!existing || existing.revoked || (existing.expires_at && existing.expires_at < new Date().toISOString())) {
        return this.formatSQLiteResult<AccessCodeRow | null>(null, new Error('invalid_code'));
      }

      this.sqliteDb.prepare(`
        UPDATE access_codes
        SET last_used_at = datetime('now'), use_count = use_count + 1
        WHERE id = ?
      `).run(existing.id);

      const result = this.sqliteDb.prepare(`
        SELECT id, code, owner_user_id as ownerUserId, is_used as isUsed, used_at as usedAt,
               use_count as useCount, reusable, revoked, expires_at as expiresAt,
               last_used_at as lastUsedAt, community_pool_id as communityPoolId
        FROM access_codes WHERE id = ?
      `).get(existing.id) as any;

      const row: AccessCodeRow = {
        id: String(result.id),
        code: result.code,
        useCount: result.useCount,
        reusable: Boolean(result.reusable),
        ownerUserId: result.ownerUserId || null,
        revoked: Boolean(result.revoked),
        expiresAt: result.expiresAt || null,
        lastUsedAt: result.lastUsedAt || null,
        communityPoolId: result.communityPoolId ? String(result.communityPoolId) : null,
        isUsed: Boolean(result.isUsed),
      };
      return this.formatSQLiteResult<AccessCodeRow>(row);
    } catch (error) {
      console.error('SQLite getAccessCode error:', error);
      return this.formatSQLiteResult<AccessCodeRow | null>(null, error as Error);
    }
  }

  async claimAccessCode(code: string, userId: string): Promise<DatabaseResult<AccessCodeRow>> {
    try {
      const normalized = code.trim().toLowerCase();
      const transaction = this.sqliteDb.transaction(() => {
        const existing = this.sqliteDb.prepare(`SELECT * FROM access_codes WHERE code = ?`).get(normalized) as any;
        if (!existing || existing.revoked || (existing.expires_at && existing.expires_at < new Date().toISOString())) {
          throw new Error('invalid_code');
        }
        if (existing.is_used && (!userId || (existing.owner_user_id && existing.owner_user_id !== userId))) {
          throw new Error('code_already_used');
        }

        const updated = this.sqliteDb.prepare(`
          UPDATE access_codes
          SET is_used = 1,
              reusable = 1,
              owner_user_id = COALESCE(owner_user_id, ?),
              used_at = COALESCE(used_at, datetime('now')),
              last_used_at = datetime('now'),
              use_count = use_count + 1
          WHERE code = ?
          RETURNING id, code, owner_user_id as ownerUserId, is_used as isUsed, used_at as usedAt,
                   use_count as useCount, reusable, revoked, expires_at as expiresAt, last_used_at as lastUsedAt, community_pool_id as communityPoolId
        `).get(userId, normalized) as any;

        return {
          id: String(updated.id),
          code: updated.code,
          useCount: updated.useCount,
          reusable: Boolean(updated.reusable),
          ownerUserId: updated.ownerUserId || null,
          revoked: Boolean(updated.revoked),
          expiresAt: updated.expiresAt || null,
          lastUsedAt: updated.lastUsedAt || null,
          communityPoolId: updated.communityPoolId ? String(updated.communityPoolId) : null,
          isUsed: Boolean(updated.isUsed),
        } as AccessCodeRow;
      });

      const result = transaction();
      return this.formatSQLiteResult<AccessCodeRow>(result);
    } catch (error) {
      console.error('SQLite claimAccessCode error:', error);
      return this.formatSQLiteResult<AccessCodeRow>(null, error as Error);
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
      console.error('SQLite markAccessCodeAsUsed error:', error);
      return this.formatSQLiteResult(null as any, error as Error);
    }
  }

  async createUser(email: string, communityPoolId: number | string, role: string = 'SEEKER'): Promise<DatabaseResult<any>> {
    try {
      const stmt = this.sqliteDb.prepare(`
        INSERT INTO users (email, community_pool_id, role, created_at, updated_at)
        VALUES (?, ?, ?, datetime('now'), datetime('now'))
      `);
      const insertResult = stmt.run(email, communityPoolId, role);

      if (insertResult.lastInsertRowid) {
        const user = this.sqliteDb.prepare(`
          SELECT id, email, community_pool_id, role FROM users WHERE id = ?
        `).get(insertResult.lastInsertRowid) as any;

        return this.formatSQLiteResult(user);
      }
      return this.formatSQLiteResult(null, new Error('Failed to create user'));
    } catch (error) {
      console.error('SQLite createUser error:', error);
      return this.formatSQLiteResult(null as any, error as Error);
    }
  }

  async createUserWithId(id: string | number, email: string, communityPoolId: number | string, role: string = 'SEEKER'): Promise<DatabaseResult<any>> {
    // SQLite uses autoincrement, so fall back to createUser
    return this.createUser(email, communityPoolId, role);
  }

  async getUserByEmail(email: string): Promise<DatabaseResult<any>> {
    try {
      const result = this.sqliteDb.prepare(`
        SELECT id, email, community_pool_id, role, created_at, updated_at
        FROM users
        WHERE email = ?
      `).get(email) as any;
      const mapped = result
        ? {
            id: result.id,
            email: result.email,
            communityPoolId: result.community_pool_id,
            role: result.role,
            createdAt: result.created_at,
            updatedAt: result.updated_at,
          }
        : null;
      return this.formatSQLiteResult(mapped);
    } catch (error) {
      console.error('SQLite getUserByEmail error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async getUserById(id: string | number): Promise<DatabaseResult<any>> {
    try {
      const result = this.sqliteDb.prepare(`
        SELECT id, email, community_pool_id, role, is_active
        FROM users
        WHERE id = ?
      `).get(id) as any;
      const mapped = result
        ? {
            id: result.id,
            email: result.email,
            community_pool_id: result.community_pool_id,
            role: result.role,
            is_active: (result as any).is_active ?? 1,
          }
        : null;
      return this.formatSQLiteResult(mapped);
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
      `).all(poolId) as any[];
      const mapped = rows.map(r => ({
        id: r.id,
        email: r.email,
        communityPoolId: r.community_pool_id,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }));
      return this.formatSQLiteArrayResult(mapped);
    } catch (error) {
      console.error('SQLite getUsersByCommunityPool error:', error);
      return this.formatSQLiteArrayResult(null, error as Error);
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
      console.error('SQLite getUsersByAccessCode error:', error);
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
      console.error('SQLite upsertUserOnAuth error:', error);
      return this.formatSQLiteResult(null as any, error as Error);
    }
  }

  async ensureProfileExists(userId: string): Promise<DatabaseResult<ProfileData>> {
    try {
      const row = this.sqliteDb.prepare(`SELECT id FROM profiles WHERE user_id = ?`).get(userId) as any;
      if (row) return this.formatSQLiteResult({ id: row.id, userId } as ProfileData);
      const insert = this.sqliteDb.prepare(`INSERT INTO profiles (user_id, first_name, is_complete) VALUES (?, 'Unknown', 0)`);
      insert.run(userId);
      const inserted = this.sqliteDb.prepare(`SELECT id FROM profiles WHERE user_id = ?`).get(userId) as any;
      return this.formatSQLiteResult({ id: inserted.id, userId } as ProfileData);
    } catch (error) {
      console.error('SQLite ensureProfileExists error:', error);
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
      console.error('SQLite setUserActiveStatus error:', error);
      return this.formatSQLiteResult(null as any, error as Error);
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

  async getPartnerPreferences(userId: string | number): Promise<DatabaseResult<any>> {
    try {
      const result = this.sqliteDb.prepare(`
        SELECT * FROM partner_preferences WHERE user_id = ?
      `).get(userId) as any;

      if (!result) {
        return { data: null, error: null };
      }

      // Parse JSON fields for SQLite
      const preferences = {
        ...result,
        acceptCities: result.accept_cities ? JSON.parse(result.accept_cities) : null,
        acceptRelocate: result.accept_relocate ? JSON.parse(result.accept_relocate) : null,
        acceptPrayer: result.accept_prayer ? JSON.parse(result.accept_prayer) : null,
        acceptEducation: result.accept_education ? JSON.parse(result.accept_education) : null,
        acceptSmoking: result.accept_smoking ? JSON.parse(result.accept_smoking) : null,
        acceptHasChildren: result.accept_has_children ? JSON.parse(result.accept_has_children) : null,
        acceptWantsChildren: result.accept_wants_children ? JSON.parse(result.accept_wants_children) : null,
        importanceOverrides: result.importance_overrides ? JSON.parse(result.importance_overrides) : null,
        dealBreakers: result.deal_breakers ? JSON.parse(result.deal_breakers) : null,
      };

      return this.formatSQLiteResult(preferences);
    } catch (error) {
      console.error('SQLite getPartnerPreferences error:', error);
      return this.formatSQLiteResult(null, error as Error);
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
        this.sqliteDb.prepare(`
          INSERT INTO partner_preferences (
            user_id, accept_cities, accept_relocate, accept_prayer,
            accept_education, accept_smoking, accept_has_children,
            accept_wants_children, age_min, age_max,
            importance_overrides, deal_breakers,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
        `).run(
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
      console.error('SQLite upsertPartnerPreferences error:', error);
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
      console.error('SQLite getMatchingCandidates error:', error);
      return this.formatSQLiteArrayResult([], error as Error);
    }
  }

  async getProfileForMatching(userId: string): Promise<DatabaseResult<any>> {
    try {
      const result = this.sqliteDb.prepare('SELECT * FROM profiles WHERE user_id = ?').get(userId);
      return this.formatSQLiteResult(result);
    } catch (error) {
      console.error('SQLite getProfileForMatching error:', error);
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
      console.error('SQLite getCandidatePreferences error:', error);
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
      console.error('SQLite insertMatchHistory error:', error);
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
      console.error('SQLite getMaxMatchRound error:', error);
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
      console.error('SQLite getUserCommunityPool error:', error);
      return { data: null, error: { message: (error as Error).message } };
    }
  }

  async getCandidatePreferencesSingle(userId: string): Promise<DatabaseResult<any>> {
    try {
      const result = this.sqliteDb.prepare('SELECT * FROM partner_preferences WHERE user_id = ?').get(userId);
      return this.formatSQLiteResult(result);
    } catch (error) {
      console.error('SQLite getCandidatePreferencesSingle error:', error);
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
      console.error('SQLite insertMatchRecord error:', error);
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
      console.error('SQLite insertMatchExplanation error:', error);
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
      console.error('SQLite updateMatchRound error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async getAllCommunityPools(): Promise<DatabaseResult<any[]>> {
    try {
      const rows = this.sqliteDb.prepare(`SELECT id FROM community_pools`).all() as any[];
      const mapped = rows.map(r => ({ id: r.id }));
      return this.formatSQLiteArrayResult(mapped);
    } catch (error) {
      console.error('SQLite getAllCommunityPools error:', error);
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
      console.error('SQLite getActiveSeekers error:', error);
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
      console.error('SQLite getMatchesForSeeker error:', error);
      return this.formatSQLiteArrayResult([], error as Error);
    }
  }

  async getMatchesForCurrentUser(_token: string): Promise<any[]> {
    return [];
  }

  async close(): Promise<void> {
    if (this.sqliteDb) {
      this.sqliteDb.close();
    }
  }
}
