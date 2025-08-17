import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { BaseDatabaseClient } from './base';
import { DatabaseResult } from './types';
import { envConfig } from '../envConfig';

export class ProductionDatabaseClient extends BaseDatabaseClient {
  private supabaseClient: SupabaseClient;

  constructor() {
    super();
    this.supabaseClient = this.initializeSupabaseConnection();
  }

  private initializeSupabaseConnection(): SupabaseClient {
    const cfg = envConfig();
    // Prefer service role key on server to bypass RLS in API routes
    const supabaseUrl = cfg.supabaseUrl || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = cfg.serviceKey || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    console.log('🔍 Supabase Configuration Check:', {
      hasUrl: !!supabaseUrl,
      hasServiceKey: !!cfg.serviceKey,
      usingServiceKey: !!cfg.serviceKey,
      hasAnonKey: !!(process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      urlPrefix: supabaseUrl ? supabaseUrl.substring(0, 20) + '...' : 'missing'
    });

    if (!supabaseUrl || !supabaseKey) {
      console.warn('⚠️ Supabase credentials missing:', {
        SUPABASE_URL: !!supabaseUrl,
        SERVICE_ROLE_KEY: !!cfg.serviceKey,
        ANON_KEY: !!(process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
        NODE_ENV: process.env.NODE_ENV
      });
      throw new Error('Supabase credentials are required for production');
    }

    try {
      const client = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
      console.log(`✅ Supabase client created (${cfg.serviceKey ? 'service-role' : 'anon'})`);
      return client;
    } catch (error) {
      console.error('❌ Failed to initialize Supabase client:', error);
      throw error;
    }
  }

  async getAccessCode(code: string): Promise<DatabaseResult<any>> {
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

      return result as any;
    } catch (error) {
      console.error('Supabase getAccessCode error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async claimAccessCode(code: string): Promise<DatabaseResult<any>> {
    try {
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

      return result as any;
    } catch (error) {
      console.error('Supabase claimAccessCode exception:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async markAccessCodeAsUsed(codeId: number): Promise<DatabaseResult<any>> {
    try {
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

  async createUser(email: string, communityPoolId: number | string): Promise<DatabaseResult<any>> {
    try {
      const now = new Date().toISOString();
      let result = await this.supabaseClient
        .from('users')
        .insert({ email, communityPoolId, createdAt: now, updatedAt: now })
        .select('id, email, communityPoolId')
        .maybeSingle();

      if ((result as any).error) {
        // If error mentions column not existing, try snake_case
        const message = (result as any).error.message || '';
        if (message.includes('column') && (message.includes('communityPoolId') || message.includes('createdAt') || message.includes('updatedAt'))) {
          result = await this.supabaseClient
            .from('users')
            .insert({ email, community_pool_id: communityPoolId, created_at: now, updated_at: now })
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
          .insert({ email, community_pool_id: communityPoolId, created_at: now, updated_at: now })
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

  async createUserWithId(id: string | number, email: string, communityPoolId: number | string): Promise<DatabaseResult<any>> {
    try {
      const now = new Date().toISOString();
      let result = await this.supabaseClient
        .from('users')
        .insert({ id, email, communityPoolId, createdAt: now, updatedAt: now })
        .select('id, email, communityPoolId')
        .maybeSingle();

      if ((result as any).error) {
        // If error mentions column not existing, try snake_case
        const message: string = (result as any).error.message || '';
        if (message.includes('column') && (message.includes('communityPoolId') || message.includes('createdAt') || message.includes('updatedAt'))) {
          result = await this.supabaseClient
            .from('users')
            .insert({ id, email, community_pool_id: communityPoolId, created_at: now, updated_at: now })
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
    try {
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

  async getUsersByCommunityPool(poolId: number | string): Promise<DatabaseResult<any[]>> {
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

  async getUsersByAccessCode(accessCode: string): Promise<DatabaseResult<any[]>> {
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

  async getProfileByUserId(userId: string | number): Promise<DatabaseResult<any>> {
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
    try {
      const now = new Date().toISOString();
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
        created_at: now,
        updated_at: now,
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

  async getCommunityPoolById(poolId: number | string): Promise<DatabaseResult<any>> {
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

  async healthCheck(): Promise<{ status: 'ok' | 'error', database: 'sqlite' | 'supabase', message?: string }> {
    try {
      const { error } = await this.supabaseClient.from('users').select('count').limit(1);
      if (error) {
        return { status: 'error', database: 'supabase', message: error.message };
      }
      return { status: 'ok', database: 'supabase' };
    } catch (error) {
      return {
        status: 'error',
        database: 'supabase',
        message: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async close(): Promise<void> {
    // Supabase client doesn't need explicit closing
  }
}
