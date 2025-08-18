import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { BaseDatabaseClient } from './base';
import { DatabaseResult } from './types';
import { envConfig } from '../envConfig';
import { randomUUID } from 'crypto';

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
          // First try to find by ID
          const existingById = await this.supabaseClient
            .from('users')
            .select('id, email, communityPoolId')
            .eq('id', id)
            .maybeSingle();

          if (existingById.data) {
            console.log('🔄 Found existing user by ID during createUserWithId', {
              requestedId: id,
              existingEmail: existingById.data.email,
              requestedEmail: email
            });
            const data = existingById.data as any;
            return {
              data: { id: data.id, email: data.email, communityPoolId: data.communityPoolId },
              error: null,
            };
          }

          // If not found by ID, check if there's a user with the same email
          if (email) {
            const existingByEmail = await this.supabaseClient
              .from('users')
              .select('id, email, communityPoolId')
              .eq('email', email)
              .maybeSingle();

            if (existingByEmail.data) {
              console.log('🔄 Found existing user by email during createUserWithId', {
                requestedId: id,
                existingId: existingByEmail.data.id,
                email: email
              });

              // This is a more complex scenario - same email, different ID
              // For auth consistency, we should update the existing user's ID to match Supabase Auth
              console.log('⚠️ Email exists with different ID, updating existing user ID to match Supabase Auth');

              const updateResult = await this.supabaseClient
                .from('users')
                .update({ id: id, updatedAt: now })
                .eq('email', email)
                .select('id, email, communityPoolId')
                .maybeSingle();

              if (updateResult.data) {
                console.log('✅ Successfully updated existing user ID to match Supabase Auth', {
                  oldId: existingByEmail.data.id,
                  newId: id,
                  email: email
                });
                const data = updateResult.data as any;
                return {
                  data: { id: data.id, email: data.email, communityPoolId: data.communityPoolId },
                  error: null,
                };
              } else {
                console.error('❌ Failed to update existing user ID', {
                  error: updateResult.error?.message
                });
              }
            }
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
        // Always generate explicit UUID to avoid Supabase auto-generation issues
        const explicitId = randomUUID();

        const insertData = {
          id: explicitId, // Always provide explicit UUID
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

        console.log('🔍 Inserting profile data with explicit UUID:', {
          id: explicitId,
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

        result = await this.supabaseClient
          .from('profiles')
          .insert(insertData)
          .select('*')
          .single();

        console.log('✅ Insert operation completed:', {
          success: !result.error,
          hasData: !!result.data,
          error: result.error?.message,
          providedId: explicitId
        });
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
      const now = new Date().toISOString();

      // First, try to find existing profile
      const { data: existingProfile } = await this.supabaseClient
        .from('profiles')
        .select('id')
        .eq('userId', userId)
        .maybeSingle();

      const updatePayload = {
        deenRank: payload.deenRank ?? null,
        familyRank: payload.familyRank ?? null,
        careerRank: payload.careerRank ?? null,
        financialStabilityRank: payload.financialStabilityRank ?? null,
        lifestyleRank: payload.lifestyleRank ?? null,
        isComplete: true,
        completedAt: now,
        updatedAt: now,
      };

      let result;

      if (existingProfile) {
        // Update existing profile
        console.log('🔍 Updating existing profile Phase2 data:', {
          userId,
          profileId: existingProfile.id,
          rankings: updatePayload
        });

        result = await this.supabaseClient
          .from('profiles')
          .update(updatePayload)
          .eq('userId', userId)
          .select('*')
          .single();
      } else {
        // Profile doesn't exist, create with Phase2 data and explicit UUID
        console.log('⚠️ No existing profile found for Phase2, creating new profile with rankings');

        const explicitId = randomUUID();
        const insertData = {
          id: explicitId,
          userId: userId,
          // Required fields with placeholder values (Phase1 should have been completed first)
          firstName: 'Unknown',
          lastName: 'Unknown',
          age: 25,
          gender: 'UNKNOWN',
          city: 'Unknown',
          bio: null,
          willingToRelocate: null,
          prayerFrequency: null,
          hijabView: null,
          educationLevel: null,
          smokingView: null,
          hasChildren: false,
          wantsChildren: false,
          createdAt: now,
          ...updatePayload
        };

        console.log('🔍 Creating new profile with Phase2 data and explicit UUID:', {
          id: explicitId,
          userId,
          rankings: {
            deenRank: insertData.deenRank,
            familyRank: insertData.familyRank,
            careerRank: insertData.careerRank,
            financialStabilityRank: insertData.financialStabilityRank,
            lifestyleRank: insertData.lifestyleRank
          }
        });

        result = await this.supabaseClient
          .from('profiles')
          .insert(insertData)
          .select('*')
          .single();
      }

      const { data, error } = result;

      if (error) {
        console.error('Phase2 database operation failed:', {
          error: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
          userId
        });
        return { data: null, error: { message: error.message } };
      }

      console.log('✅ Phase2 Profile operation completed successfully:', {
        userId,
        profileId: data?.id,
        isComplete: data?.isComplete
      });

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

  async getPartnerPreferences(userId: string | number): Promise<DatabaseResult<any>> {
    try {
      const result = await this.supabaseClient
        .from('partner_preferences')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (result.error && result.error.code !== 'PGRST116') {
        console.error('Supabase getPartnerPreferences error:', result.error);
        return { data: null, error: { message: result.error.message } };
      }

      // Parse JSON fields if data exists
      const preferences = result.data ? {
        ...result.data,
        acceptCities: result.data.accept_cities ? JSON.parse(result.data.accept_cities) : null,
        acceptRelocate: result.data.accept_relocate ? JSON.parse(result.data.accept_relocate) : null,
        acceptPrayer: result.data.accept_prayer ? JSON.parse(result.data.accept_prayer) : null,
        acceptEducation: result.data.accept_education ? JSON.parse(result.data.accept_education) : null,
        acceptSmoking: result.data.accept_smoking ? JSON.parse(result.data.accept_smoking) : null,
        acceptHasChildren: result.data.accept_has_children ? JSON.parse(result.data.accept_has_children) : null,
        acceptWantsChildren: result.data.accept_wants_children ? JSON.parse(result.data.accept_wants_children) : null,
        importanceOverrides: result.data.importance_overrides ? JSON.parse(result.data.importance_overrides) : null,
        dealBreakers: result.data.deal_breakers ? JSON.parse(result.data.deal_breakers) : null,
      } : null;

      return { data: preferences, error: null };
    } catch (error) {
      console.error('Supabase getPartnerPreferences error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async upsertPartnerPreferences(userId: string | number, payload: any): Promise<DatabaseResult<any>> {
    try {
      // Check if preferences already exist
      const existingResult = await this.supabaseClient
        .from('partner_preferences')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle();

      const preferencesData = {
        user_id: userId,
        accept_cities: payload.acceptCities ? JSON.stringify(payload.acceptCities) : null,
        accept_relocate: payload.acceptRelocate ? JSON.stringify(payload.acceptRelocate) : null,
        accept_prayer: payload.acceptPrayer ? JSON.stringify(payload.acceptPrayer) : null,
        accept_education: payload.acceptEducation ? JSON.stringify(payload.acceptEducation) : null,
        accept_smoking: payload.acceptSmoking ? JSON.stringify(payload.acceptSmoking) : null,
        accept_has_children: payload.acceptHasChildren ? JSON.stringify(payload.acceptHasChildren) : null,
        accept_wants_children: payload.acceptWantsChildren ? JSON.stringify(payload.acceptWantsChildren) : null,
        age_min: payload.ageMin || null,
        age_max: payload.ageMax || null,
        importance_overrides: payload.importanceOverrides ? JSON.stringify(payload.importanceOverrides) : null,
        deal_breakers: payload.dealBreakers ? JSON.stringify(payload.dealBreakers) : null,
        updated_at: new Date().toISOString(),
      };

      let result;
      if (existingResult.data) {
        // Update existing preferences
        result = await this.supabaseClient
          .from('partner_preferences')
          .update(preferencesData)
          .eq('user_id', userId)
          .select('*')
          .maybeSingle();
      } else {
        // Create new preferences with explicit UUID
        const explicitId = randomUUID();
        result = await this.supabaseClient
          .from('partner_preferences')
          .insert({ 
            id: explicitId, 
            ...preferencesData,
            created_at: new Date().toISOString()
          })
          .select('*')
          .maybeSingle();
      }

      if (result.error) {
        console.error('Supabase upsertPartnerPreferences error:', result.error);
        return { data: null, error: { message: result.error.message } };
      }

      return { data: result.data, error: null };
    } catch (error) {
      console.error('Supabase upsertPartnerPreferences error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async getMatchingCandidates(filters: { communityPoolId: string; seekerId: string; gender: string }): Promise<DatabaseResult<any[]>> {
    try {
      const result = await this.supabaseClient
        .from('profiles')
        .select(`
          userId,
          age,
          city,
          gender,
          prayerFrequency,
          educationLevel,
          smokingView,
          hasChildren,
          wantsChildren,
          willingToRelocate,
          deenRank,
          familyRank,
          careerRank,
          financialStabilityRank,
          lifestyleRank,
          isComplete,
          users!inner(
            id,
            isActive,
            communityPoolId
          )
        `)
        .eq('users.communityPoolId', filters.communityPoolId)
        .eq('users.isActive', true)
        .eq('isComplete', true)
        .eq('gender', filters.gender)
        .neq('userId', filters.seekerId);

      if (result.error) {
        console.error('Supabase getMatchingCandidates error:', result.error);
        return { data: [], error: { message: result.error.message } };
      }

      return { data: result.data || [], error: null };
    } catch (error) {
      console.error('Supabase getMatchingCandidates error:', error);
      return this.formatSQLiteArrayResult([], error as Error);
    }
  }

  async getProfileForMatching(userId: string): Promise<DatabaseResult<any>> {
    try {
      const result = await this.supabaseClient
        .from('profiles')
        .select('*')
        .eq('userId', userId)  // Fixed: use 'userId' (camelCase) to match actual schema
        .single();

      if (result.error) {
        console.error('Supabase getProfileForMatching error:', result.error);
        return { data: null, error: { message: result.error.message } };
      }

      return { data: result.data, error: null };
    } catch (error) {
      console.error('Supabase getProfileForMatching error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async getCandidatePreferences(userIds: string[]): Promise<DatabaseResult<any[]>> {
    try {
      const result = await this.supabaseClient
        .from('partner_preferences')
        .select('*')
        .in('user_id', userIds);

      if (result.error) {
        console.error('Supabase getCandidatePreferences error:', result.error);
        return { data: [], error: { message: result.error.message } };
      }

      return { data: result.data || [], error: null };
    } catch (error) {
      console.error('Supabase getCandidatePreferences error:', error);
      return this.formatSQLiteArrayResult([], error as Error);
    }
  }

  async insertMatchHistory(match: { id: string; seekerId: string; candidateId: string; score: number; reasons: string; timestamp: string }): Promise<DatabaseResult<any>> {
    try {
      const result = await this.supabaseClient
        .from('match_history')
        .insert({
          id: match.id,
          seeker_id: match.seekerId,
          candidate_id: match.candidateId,
          compatibility_score: match.score,
          reasons: match.reasons,
          created_at: match.timestamp
        })
        .select()
        .single();

      if (result.error) {
        console.error('Supabase insertMatchHistory error:', result.error);
        return { data: null, error: { message: result.error.message } };
      }

      return { data: result.data, error: null };
    } catch (error) {
      console.error('Supabase insertMatchHistory error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async getMaxMatchRound(seekerId: string): Promise<DatabaseResult<number>> {
    try {
      const result = await this.supabaseClient
        .from('match_history')
        .select('match_round')
        .eq('seeker_id', seekerId)
        .order('match_round', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (result.error) {
        console.error('Supabase getMaxMatchRound error:', result.error);
        return { data: 0, error: { message: result.error.message } };
      }

      return { data: result.data?.match_round || 0, error: null };
    } catch (error) {
      console.error('Supabase getMaxMatchRound error:', error);
      return { data: 0, error: { message: (error as Error).message } };
    }
  }

  async getUserCommunityPool(userId: string): Promise<DatabaseResult<string>> {
    try {
      const result = await this.supabaseClient
        .from('users')
        .select('communityPoolId, community_pool_id')
        .eq('id', userId)
        .single();

      if (result.error) {
        console.error('Supabase getUserCommunityPool error:', result.error);
        return { data: null, error: { message: result.error.message } };
      }

      // Handle both naming conventions
      const communityPoolId = result.data.communityPoolId || result.data.community_pool_id;
      return { data: communityPoolId, error: null };
    } catch (error) {
      console.error('Supabase getUserCommunityPool error:', error);
      return { data: null, error: { message: (error as Error).message } };
    }
  }

  async getCandidatePreferencesSingle(userId: string): Promise<DatabaseResult<any>> {
    try {
      const result = await this.supabaseClient
        .from('partner_preferences')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (result.error) {
        console.error('Supabase getCandidatePreferencesSingle error:', result.error);
        return { data: null, error: { message: result.error.message } };
      }

      return { data: result.data, error: null };
    } catch (error) {
      console.error('Supabase getCandidatePreferencesSingle error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async insertMatchRecord(match: any): Promise<DatabaseResult<any>> {
    try {
      const result = await this.supabaseClient
        .from('matches')
        .insert(match)
        .select()
        .single();

      if (result.error) {
        console.error('Supabase insertMatchRecord error:', result.error);
        return { data: null, error: { message: result.error.message } };
      }

      return { data: result.data, error: null };
    } catch (error) {
      console.error('Supabase insertMatchRecord error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async insertMatchExplanation(explanation: any): Promise<DatabaseResult<any>> {
    try {
      const result = await this.supabaseClient
        .from('match_explanations')
        .insert(explanation)
        .select()
        .single();

      if (result.error) {
        console.error('Supabase insertMatchExplanation error:', result.error);
        return { data: null, error: { message: result.error.message } };
      }

      return { data: result.data, error: null };
    } catch (error) {
      console.error('Supabase insertMatchExplanation error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async updateMatchRound(seekerId: string, round: number): Promise<DatabaseResult<any>> {
    try {
      const result = await this.supabaseClient
        .from('match_rounds')
        .upsert({
          seeker_id: seekerId,
          match_round: round,
          updated_at: new Date().toISOString()
        })
        .select()
        .single();

      if (result.error) {
        console.error('Supabase updateMatchRound error:', result.error);
        return { data: null, error: { message: result.error.message } };
      }

      return { data: result.data, error: null };
    } catch (error) {
      console.error('Supabase updateMatchRound error:', error);
      return this.formatSQLiteResult(null, error as Error);
    }
  }

  async getActiveSeekers(): Promise<DatabaseResult<any[]>> {
    try {
      const result = await this.supabaseClient
        .from('users')
        .select(`
          id,
          profiles!inner(isComplete)
        `)
        .eq('isActive', true)
        .eq('profiles.isComplete', true);

      if (result.error) {
        console.error('Supabase getActiveSeekers error:', result.error);
        return { data: [], error: { message: result.error.message } };
      }

      return { data: result.data || [], error: null };
    } catch (error) {
      console.error('Supabase getActiveSeekers error:', error);
      return this.formatSQLiteArrayResult([], error as Error);
    }
  }

  async close(): Promise<void> {
    // Supabase client doesn't need explicit closing
  }
}
