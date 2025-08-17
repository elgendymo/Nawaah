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
    const supabaseUrl = cfg.supabaseUrl || process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = cfg.serviceKey || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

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
      const result = await this.supabaseClient
        .from('access_codes')
        .select(`
          id, code, isUsed,
          community_pools (id, name, location, description)
        `)
        .ilike('code', code)
        .eq('isUsed', false)
        .maybeSingle();

      if ((result as any).error) {
        return result as any;
      }

      if (!result.data) {
        return { data: null, error: null };
      }

      // Normalize the response
      const data = result.data as any;
      return {
        data: {
          id: data.id,
          code: data.code,
          isUsed: data.isUsed,
          community_pools: data.community_pools,
        },
        error: null,
      };
    } catch (error) {
      console.error('Supabase getAccessCode error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async claimAccessCode(code: string): Promise<DatabaseResult<any>> {
    try {
      const result = await this.supabaseClient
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
        return result as any;
      }

      if (!result.data) {
        return { data: null, error: { message: 'Access code not found or already used' } };
      }

      const data = result.data as any;
      return {
        data: {
          id: data.id,
          code: data.code,
          isUsed: data.isUsed,
          community_pools: data.community_pools,
        },
        error: null,
      };
    } catch (error) {
      console.error('Supabase claimAccessCode exception:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async markAccessCodeAsUsed(codeId: number): Promise<DatabaseResult<any>> {
    try {
      const result = await this.supabaseClient
        .from('access_codes')
        .update({ isUsed: true, usedAt: new Date().toISOString() })
        .eq('id', codeId)
        .eq('isUsed', false);

      return result as any;
    } catch (error) {
      console.error('Supabase markAccessCodeAsUsed error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async createUser(email: string, communityPoolId: number | string): Promise<DatabaseResult<any>> {
    try {
      const now = new Date().toISOString();
      const result = await this.supabaseClient
        .from('users')
        .insert({ email, communityPoolId, createdAt: now, updatedAt: now })
        .select('id, email, communityPoolId')
        .maybeSingle();

      if ((result as any).error) {
        return result as any;
      }

      if (!result.data) {
        return { data: null, error: { message: 'Failed to create user' } };
      }

      const data = result.data as any;
      return {
        data: { id: data.id, email: data.email, communityPoolId: data.communityPoolId },
        error: null,
      };
    } catch (error) {
      console.error('Supabase createUser error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async createUserWithId(id: string | number, email: string, communityPoolId: number | string): Promise<DatabaseResult<any>> {
    try {
      const now = new Date().toISOString();
      const result = await this.supabaseClient
        .from('users')
        .insert({ id, email, communityPoolId, createdAt: now, updatedAt: now })
        .select('id, email, communityPoolId')
        .maybeSingle();

      if ((result as any).error) {
        const message: string = (result as any).error.message || '';
        // If duplicate key on id/email, treat as success by fetching existing
        if (/duplicate|unique/i.test(message)) {
          const existing = await this.supabaseClient
            .from('users')
            .select('id, email, communityPoolId')
            .eq('id', id)
            .maybeSingle();
          if (existing.data) {
            const data = existing.data as any;
            return {
              data: { id: data.id, email: data.email, communityPoolId: data.communityPoolId },
              error: null,
            };
          }
        }
        return result as any;
      }

      if (!result.data) {
        return { data: null, error: { message: 'Failed to create user' } };
      }

      const data = result.data as any;
      return {
        data: { id: data.id, email: data.email, communityPoolId: data.communityPoolId },
        error: null,
      };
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
        .select('id, email, communityPoolId, createdAt, updatedAt')
        .eq('communityPoolId', poolId);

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
        .select('communityPoolId, isUsed')
        .ilike('code', accessCode)
        .single();

      if (codeError || !accessCodeData) {
        return { data: [], error: null };
      }

      // Check if the code is used
      if (!accessCodeData.isUsed) {
        return { data: [], error: null };
      }

      // Get users from that community pool
      const { data, error } = await this.supabaseClient
        .from('users')
        .select('id, email, communityPoolId, createdAt, updatedAt')
        .eq('communityPoolId', accessCodeData.communityPoolId);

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
        .eq('userId', userId)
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

      // First, try to find existing profile
      const { data: existingProfile } = await this.supabaseClient
        .from('profiles')
        .select('id')
        .eq('userId', userId)
        .maybeSingle();

      // Validate required fields before database operation
      const requiredFields = ['firstName', 'lastName', 'age', 'gender', 'city'];
      for (const field of requiredFields) {
        if (!payload[field] || payload[field] === null) {
          return {
            data: null,
            error: { message: `Required field '${field}' is missing or null` }
          };
        }
      }

      // Convert and validate data types
      const processedPayload = {
        firstName: String(payload.firstName).trim(),
        lastName: String(payload.lastName).trim(),
        age: typeof payload.age === 'string' ? parseInt(payload.age, 10) : payload.age,
        gender: String(payload.gender).trim(),
        city: String(payload.city).trim(),
        bio: payload.bio ? String(payload.bio).trim() : null,
        willingToRelocate: payload.willingToRelocate || null,
        prayerFrequency: payload.prayerFrequency || null,
        hijabView: payload.hijabView || null,
        educationLevel: payload.educationLevel || null,
        smokingView: payload.smokingView || null,
        hasChildren: payload.hasChildren !== null ?
          (typeof payload.hasChildren === 'string' ?
            payload.hasChildren === 'true' :
            Boolean(payload.hasChildren)) : false,
        wantsChildren: payload.wantsChildren !== null ?
          (typeof payload.wantsChildren === 'string' ?
            payload.wantsChildren === 'true' :
            Boolean(payload.wantsChildren)) : false,
        updatedAt: now,
      };

      // Validate age range
      if (processedPayload.age < 18 || processedPayload.age > 100) {
        return {
          data: null,
          error: { message: 'Age must be between 18 and 100' }
        };
      }

      let result;

      if (existingProfile) {
        // Update existing profile
        result = await this.supabaseClient
          .from('profiles')
          .update(processedPayload)
          .eq('userId', userId)
          .select('*')
          .single();
      } else {
        // Insert new profile with all required fields
        const insertData = {
          userId: userId,
          ...processedPayload,
          createdAt: now,
          // Set default rankings for new profiles (required fields)
          deenRank: 1,
          familyRank: 2,
          careerRank: 3,
          financialStabilityRank: 4,
          lifestyleRank: 5,
          isComplete: false
        };

        console.log('🔍 Inserting profile data:', {
          userId,
          requiredFields: {
            firstName: insertData.firstName,
            lastName: insertData.lastName,
            age: insertData.age,
            gender: insertData.gender,
            city: insertData.city
          },
          insertDataKeys: Object.keys(insertData)
        });

        // Try insert operation with better error handling
        try {
          result = await this.supabaseClient
            .from('profiles')
            .insert(insertData)
            .select('*')
            .single();

          console.log('✅ Insert operation completed:', {
            success: !result.error,
            hasData: !!result.data,
            error: result.error?.message
          });
        } catch (insertError) {
          console.error('❌ Insert operation threw exception:', insertError);

          // If insert fails, try with explicit ID generation using crypto.randomUUID()
          console.log('🔄 Retrying with explicit UUID generation...');
          const explicitId = crypto.randomUUID();

          const insertDataWithId = {
            id: explicitId,
            ...insertData
          };

          console.log('🔍 Retrying insert with explicit UUID:', { id: explicitId });

          result = await this.supabaseClient
            .from('profiles')
            .insert(insertDataWithId)
            .select('*')
            .single();
        }
      }

      const { data, error } = result;

      if (error) {
        console.error('Database operation failed:', {
          error: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint
        });
        return { data: null, error: { message: error.message } };
      }

      return { data: data ? this.mapProfileRow(data) : null, error: null };
    } catch (error) {
      console.error('Supabase upsertProfilePhase1 error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async upsertProfilePhase2(userId: string | number, payload: any): Promise<DatabaseResult<any>> {
    try {
      const updatePayload = {
        deenRank: payload.deenRank ?? null,
        familyRank: payload.familyRank ?? null,
        careerRank: payload.careerRank ?? null,
        financialStabilityRank: payload.financialStabilityRank ?? null,
        lifestyleRank: payload.lifestyleRank ?? null,
        isComplete: true,
        completedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const { data, error } = await this.supabaseClient
        .from('profiles')
        .upsert({ userId: userId, ...updatePayload }, { onConflict: 'userId' })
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
