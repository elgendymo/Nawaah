import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { BaseDatabaseClient } from './base';
import { DatabaseResult } from './types';
import { envConfig } from '../envConfig';
import { randomUUID } from 'crypto';

const PROFILE_SELECT_FIELDS = `
  id,
  userId:user_id,
  firstName:first_name,
  lastName:last_name,
  age,
  gender,
  city,
  bio,
  willingToRelocate:willing_to_relocate,
  prayerFrequency:prayer_frequency,
  hijabView:hijab_view,
  educationLevel:education_level,
  smokingView:smoking_view,
  hasChildren:has_children,
  wantsChildren:wants_children,
  deenRank:deen_rank,
  familyRank:family_rank,
  careerRank:career_rank,
  financialStabilityRank:financial_stability_rank,
  lifestyleRank:lifestyle_rank,
  isComplete:is_complete,
  completedAt:completed_at,
  createdAt:created_at,
  updatedAt:updated_at
`;

const PARTNER_PREFS_SELECT = `
  userId:user_id,
  acceptCities:accept_cities,
  acceptRelocate:accept_relocate,
  acceptPrayer:accept_prayer,
  acceptEducation:accept_education,
  acceptSmoking:accept_smoking,
  acceptHasChildren:accept_has_children,
  acceptWantsChildren:accept_wants_children,
  ageMin:age_min,
  ageMax:age_max,
  importanceOverrides:importance_overrides,
  dealBreakers:deal_breakers,
  createdAt:created_at,
  updatedAt:updated_at
`;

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
      // First try to get the access code without is_used filter to check if it exists
      const result = await this.supabaseClient
        .from('access_codes')
        .select(`
          id, code,
          communityPools:community_pools (id, name, location, description)
        `)
        .ilike('code', code)
        .maybeSingle();

      if ((result as any).error) {
        return result as any;
      }

      if (!result.data) {
        return { data: null, error: null };
      }

      // Try to check if is_used column exists by attempting to query it
      let isUsed = false;
      try {
        const usedCheckResult = await this.supabaseClient
          .from('access_codes')
          .select('is_used')
          .eq('id', result.data.id)
          .maybeSingle();

        if (!usedCheckResult.error && usedCheckResult.data) {
          isUsed = Boolean(usedCheckResult.data.is_used);
        } else if (usedCheckResult.error && usedCheckResult.error.message &&
                   usedCheckResult.error.message.includes('is_used') &&
                   usedCheckResult.error.message.includes('does not exist')) {
          // Column doesn't exist or we can't read it – assume code is already used
          console.log('is_used column not found in getAccessCode, assuming code is used');
          isUsed = true;
        }
      } catch (usedError) {
        // If the is_used column can't be queried (e.g. due to RLS), assume code is used
        console.log('is_used column not accessible in getAccessCode, assuming code is used');
        isUsed = true;
      }

      // Normalize the response
      const data = result.data as any;
      return {
        data: {
          id: data.id,
          code: data.code,
          isUsed: isUsed,
          communityPools: data.communityPools,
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
      // First get the access code to check if it exists
      const getResult = await this.supabaseClient
        .from('access_codes')
        .select(`
          id, code,
          communityPools:community_pools (id, name, location, description)
        `)
        .ilike('code', code)
        .maybeSingle();

      if ((getResult as any).error) {
        return getResult as any;
      }

      if (!getResult.data) {
        return { data: null, error: { message: 'Access code not found' } };
      }

      // Try to update with is_used if column exists, otherwise skip
      let updateResult;
      try {
        updateResult = await this.supabaseClient
          .from('access_codes')
          .update({ is_used: true, used_at: new Date().toISOString() })
          .eq('id', getResult.data.id)
          .select(`
            id, code,
            communityPools:community_pools (id, name, location, description)
          `)
          .maybeSingle();

        // Check if the error is due to missing column
        if ((updateResult as any).error) {
          const errorMessage = (updateResult as any).error.message || '';
          if (errorMessage.includes('is_used') && errorMessage.includes('does not exist')) {
            console.log('is_used column not found during update, continuing without marking as used');
            updateResult = { data: getResult.data, error: null };
          } else {
            return updateResult as any;
          }
        }
      } catch (updateError) {
        // If is_used column doesn't exist, just return the access code info
        console.log('is_used column not found during update, continuing without marking as used');
        updateResult = { data: getResult.data, error: null };
      }

      const data = updateResult.data as any;
      return {
        data: {
          id: data.id,
          code: data.code,
          isUsed: true, // Assume it's used since we're claiming it
          communityPools: data.communityPools,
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
      // Try to update with is_used if column exists, otherwise return success
      let result;
      try {
        result = await this.supabaseClient
          .from('access_codes')
          .update({ is_used: true, used_at: new Date().toISOString() })
          .eq('id', codeId);

        // Check if the error is due to missing column
        if ((result as any).error) {
          const errorMessage = (result as any).error.message || '';
          if (errorMessage.includes('is_used') && errorMessage.includes('does not exist')) {
            console.log('is_used column not found in markAccessCodeAsUsed, continuing without update');
            result = { data: { success: true }, error: null };
          }
        }
      } catch (updateError) {
        // If is_used column doesn't exist, just return success
        console.log('is_used column not found in markAccessCodeAsUsed, continuing without update');
        result = { data: { success: true }, error: null };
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
      const result = await this.supabaseClient
        .from('users')
        .insert({ email, community_pool_id: communityPoolId, created_at: now, updated_at: now })
        .select('id, email, community_pool_id:communityPoolId')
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
        .insert({ id, email, community_pool_id: communityPoolId, created_at: now, updated_at: now })
        .select('id, email, community_pool_id:communityPoolId')
        .maybeSingle();

      if ((result as any).error) {
        const message: string = (result as any).error.message || '';
        // If duplicate key on id/email, treat as success by fetching existing
        if (/duplicate|unique/i.test(message)) {
          // First try to find by ID
          const existingById = await this.supabaseClient
            .from('users')
            .select('id, email, community_pool_id:communityPoolId')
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
              .select('id, email, community_pool_id:communityPoolId')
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
                .select('id, email, community_pool_id:communityPoolId')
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
        .select('id, email, community_pool_id:communityPoolId, created_at:createdAt, updated_at:updatedAt')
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
      // First get the access code and its community pool without is_used check
      const { data: accessCodeDataRaw, error: codeError } = await this.supabaseClient
        .from('access_codes')
        .select('community_pool_id:communityPoolId')
        .ilike('code', accessCode)
        .single();

      const accessCodeData = accessCodeDataRaw as any;

      if (codeError || !accessCodeData) {
        return { data: [], error: null };
      }

      // Try to check if is_used column exists and if code is used
      let isUsed = false;
      try {
        const usedCheckResult = await this.supabaseClient
          .from('access_codes')
          .select('is_used')
          .ilike('code', accessCode)
          .single();
        
        if (!usedCheckResult.error && usedCheckResult.data) {
          isUsed = Boolean(usedCheckResult.data.is_used);
        } else if (usedCheckResult.error && usedCheckResult.error.message && 
                   usedCheckResult.error.message.includes('is_used') && 
                   usedCheckResult.error.message.includes('does not exist')) {
          // Column doesn't exist, assume code is used
          console.log('is_used column not found in getUsersByAccessCode, assuming code is used');
          isUsed = true;
        }
      } catch (usedError) {
        // is_used column doesn't exist, assume code is used (since we want to return users)
        console.log('is_used column not found in getUsersByAccessCode, assuming code is used');
        isUsed = true;
      }

      // If the code is not used, return empty array
      if (!isUsed) {
        return { data: [], error: null };
      }

      // Get users from that community pool
      const { data, error } = await this.supabaseClient
        .from('users')
        .select('id, email, community_pool_id:communityPoolId, created_at:createdAt, updated_at:updatedAt')
        .eq('community_pool_id', accessCodeData.communityPoolId);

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
        .select(PROFILE_SELECT_FIELDS)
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

      // First, try to find existing profile
      const { data: existingProfile } = await this.supabaseClient
        .from('profiles')
        .select('id')
        .eq('user_id', userId)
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
        first_name: String(payload.firstName).trim(),
        last_name: String(payload.lastName).trim(),
        age: typeof payload.age === 'string' ? parseInt(payload.age, 10) : payload.age,
        gender: String(payload.gender).trim(),
        city: String(payload.city).trim(),
        bio: payload.bio ? String(payload.bio).trim() : null,
        willing_to_relocate: payload.willingToRelocate || null,
        prayer_frequency: payload.prayerFrequency || null,
        hijab_view: payload.hijabView || null,
        education_level: payload.educationLevel || null,
        smoking_view: payload.smokingView || null,
        has_children: payload.hasChildren !== null ?
          (typeof payload.hasChildren === 'string' ?
            payload.hasChildren === 'true' :
            Boolean(payload.hasChildren)) : false,
        wants_children: payload.wantsChildren !== null ?
          (typeof payload.wantsChildren === 'string' ?
            payload.wantsChildren === 'true' :
            Boolean(payload.wantsChildren)) : false,
        updated_at: now,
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
          .eq('user_id', userId)
          .select(PROFILE_SELECT_FIELDS)
          .single();
      } else {
        // Insert new profile with all required fields
        // Always generate explicit UUID to avoid Supabase auto-generation issues
        const explicitId = randomUUID();

        const insertData = {
          id: explicitId, // Always provide explicit UUID
          user_id: userId,
          ...processedPayload,
          created_at: now,
          // Set default rankings for new profiles (required fields)
          deen_rank: 1,
          family_rank: 2,
          career_rank: 3,
          financial_stability_rank: 4,
          lifestyle_rank: 5,
          is_complete: false
        };

        console.log('🔍 Inserting profile data with explicit UUID:', {
          id: explicitId,
          userId,
          requiredFields: {
            firstName: insertData.first_name,
            lastName: insertData.last_name,
            age: insertData.age,
            gender: insertData.gender,
            city: insertData.city
          },
          insertDataKeys: Object.keys(insertData)
        });

        result = await this.supabaseClient
          .from('profiles')
          .insert(insertData)
          .select(PROFILE_SELECT_FIELDS)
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
        .eq('user_id', userId)
        .maybeSingle();

      const updatePayload = {
        deen_rank: payload.deenRank ?? null,
        family_rank: payload.familyRank ?? null,
        career_rank: payload.careerRank ?? null,
        financial_stability_rank: payload.financialStabilityRank ?? null,
        lifestyle_rank: payload.lifestyleRank ?? null,
        is_complete: true,
        completed_at: now,
        updated_at: now,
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
          .eq('user_id', userId)
          .select(PROFILE_SELECT_FIELDS)
          .single();
      } else {
        // Profile doesn't exist, create with Phase2 data and explicit UUID
        console.log('⚠️ No existing profile found for Phase2, creating new profile with rankings');

        const explicitId = randomUUID();
        const insertData = {
          id: explicitId,
          user_id: userId,
          // Required fields with placeholder values (Phase1 should have been completed first)
          first_name: 'Unknown',
          last_name: 'Unknown',
          age: 25,
          gender: 'UNKNOWN',
          city: 'Unknown',
          bio: null,
          willing_to_relocate: null,
          prayer_frequency: null,
          hijab_view: null,
          education_level: null,
          smoking_view: null,
          has_children: false,
          wants_children: false,
          created_at: now,
          ...updatePayload
        };

        console.log('🔍 Creating new profile with Phase2 data and explicit UUID:', {
          id: explicitId,
          userId,
          rankings: {
            deenRank: insertData.deen_rank,
            familyRank: insertData.family_rank,
            careerRank: insertData.career_rank,
            financialStabilityRank: insertData.financial_stability_rank,
            lifestyleRank: insertData.lifestyle_rank
          }
        });

        result = await this.supabaseClient
          .from('profiles')
          .insert(insertData)
          .select(PROFILE_SELECT_FIELDS)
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
        .select(PARTNER_PREFS_SELECT)
        .eq('user_id', userId)
        .maybeSingle();

      if (result.error && result.error.code !== 'PGRST116') {
        console.error('Supabase getPartnerPreferences error:', result.error);
        return { data: null, error: { message: result.error.message } };
      }

      // Parse JSON fields if data exists
      const preferences = result.data ? {
        ...result.data,
        acceptCities: result.data.acceptCities ? JSON.parse(result.data.acceptCities) : null,
        acceptRelocate: result.data.acceptRelocate ? JSON.parse(result.data.acceptRelocate) : null,
        acceptPrayer: result.data.acceptPrayer ? JSON.parse(result.data.acceptPrayer) : null,
        acceptEducation: result.data.acceptEducation ? JSON.parse(result.data.acceptEducation) : null,
        acceptSmoking: result.data.acceptSmoking ? JSON.parse(result.data.acceptSmoking) : null,
        acceptHasChildren: result.data.acceptHasChildren ? JSON.parse(result.data.acceptHasChildren) : null,
        acceptWantsChildren: result.data.acceptWantsChildren ? JSON.parse(result.data.acceptWantsChildren) : null,
        importanceOverrides: result.data.importanceOverrides ? JSON.parse(result.data.importanceOverrides) : null,
        dealBreakers: result.data.dealBreakers ? JSON.parse(result.data.dealBreakers) : null,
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
          .select(PARTNER_PREFS_SELECT)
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
          .select(PARTNER_PREFS_SELECT)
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
          userId:user_id,
          age,
          city,
          gender,
          prayerFrequency:prayer_frequency,
          educationLevel:education_level,
          smokingView:smoking_view,
          hasChildren:has_children,
          wantsChildren:wants_children,
          willingToRelocate:willing_to_relocate,
          deenRank:deen_rank,
          familyRank:family_rank,
          careerRank:career_rank,
          financialStabilityRank:financial_stability_rank,
          lifestyleRank:lifestyle_rank,
          isComplete:is_complete,
          users!inner(
            id,
            isActive:is_active,
            communityPoolId:community_pool_id
          )
        `)
        .eq('users.community_pool_id', filters.communityPoolId)
        .eq('users.is_active', true)
        .eq('is_complete', true)
        .eq('gender', filters.gender)
        .neq('user_id', filters.seekerId);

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
        .select(`
          userId:user_id,
          age,
          city,
          gender,
          prayerFrequency:prayer_frequency,
          educationLevel:education_level,
          smokingView:smoking_view,
          hasChildren:has_children,
          wantsChildren:wants_children,
          willingToRelocate:willing_to_relocate,
          deenRank:deen_rank,
          familyRank:family_rank,
          careerRank:career_rank,
          financialStabilityRank:financial_stability_rank,
          lifestyleRank:lifestyle_rank,
          isComplete:is_complete
        `)
        .eq('user_id', userId)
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
        .select(PARTNER_PREFS_SELECT)
        .in('user_id', userIds);

      if (result.error) {
        console.error('Supabase getCandidatePreferences error:', result.error);
        return { data: [], error: { message: result.error.message } };
      }

      const prefs = (result.data || []).map((r) => ({
        ...r,
        acceptCities: r.acceptCities ? JSON.parse(r.acceptCities) : null,
        acceptRelocate: r.acceptRelocate ? JSON.parse(r.acceptRelocate) : null,
        acceptPrayer: r.acceptPrayer ? JSON.parse(r.acceptPrayer) : null,
        acceptEducation: r.acceptEducation ? JSON.parse(r.acceptEducation) : null,
        acceptSmoking: r.acceptSmoking ? JSON.parse(r.acceptSmoking) : null,
        acceptHasChildren: r.acceptHasChildren ? JSON.parse(r.acceptHasChildren) : null,
        acceptWantsChildren: r.acceptWantsChildren ? JSON.parse(r.acceptWantsChildren) : null,
        importanceOverrides: r.importanceOverrides ? JSON.parse(r.importanceOverrides) : null,
        dealBreakers: r.dealBreakers ? JSON.parse(r.dealBreakers) : null,
      }));

      return { data: prefs, error: null };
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
        .select('id')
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
        .select('match_round:matchRound')
        .eq('seeker_id', seekerId)
        .order('match_round', { ascending: false })
        .limit(1)
        .maybeSingle();

      const data = result.data as any;

      if (result.error) {
        console.error('Supabase getMaxMatchRound error:', result.error);
        return { data: 0, error: { message: result.error.message } };
      }

      return { data: data?.matchRound || 0, error: null };
    } catch (error) {
      console.error('Supabase getMaxMatchRound error:', error);
      return { data: 0, error: { message: (error as Error).message } };
    }
  }

  async getUserCommunityPool(userId: string): Promise<DatabaseResult<string>> {
    try {
      const result = await this.supabaseClient
        .from('users')
        .select('community_pool_id:communityPoolId')
        .eq('id', userId)
        .single();

      if (result.error) {
        console.error('Supabase getUserCommunityPool error:', result.error);
        return { data: null, error: { message: result.error.message } };
      }

      const data = result.data as any;

      return { data: data.communityPoolId, error: null };
    } catch (error) {
      console.error('Supabase getUserCommunityPool error:', error);
      return { data: null, error: { message: (error as Error).message } };
    }
  }

  async getCandidatePreferencesSingle(userId: string): Promise<DatabaseResult<any>> {
    try {
      const result = await this.supabaseClient
        .from('partner_preferences')
        .select(PARTNER_PREFS_SELECT)
        .eq('user_id', userId)
        .maybeSingle();

      if (result.error) {
        console.error('Supabase getCandidatePreferencesSingle error:', result.error);
        return { data: null, error: { message: result.error.message } };
      }

      const data = result.data
        ? {
            ...result.data,
            acceptCities: result.data.acceptCities ? JSON.parse(result.data.acceptCities) : null,
            acceptRelocate: result.data.acceptRelocate ? JSON.parse(result.data.acceptRelocate) : null,
            acceptPrayer: result.data.acceptPrayer ? JSON.parse(result.data.acceptPrayer) : null,
            acceptEducation: result.data.acceptEducation ? JSON.parse(result.data.acceptEducation) : null,
            acceptSmoking: result.data.acceptSmoking ? JSON.parse(result.data.acceptSmoking) : null,
            acceptHasChildren: result.data.acceptHasChildren ? JSON.parse(result.data.acceptHasChildren) : null,
            acceptWantsChildren: result.data.acceptWantsChildren ? JSON.parse(result.data.acceptWantsChildren) : null,
            importanceOverrides: result.data.importanceOverrides ? JSON.parse(result.data.importanceOverrides) : null,
            dealBreakers: result.data.dealBreakers ? JSON.parse(result.data.dealBreakers) : null,
          }
        : null;

      return { data, error: null };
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
        .select('id')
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
        .select('id')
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
        .select('match_round:matchRound')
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
          communityPoolId:community_pool_id,
          profiles!inner(is_complete:isComplete)
        `)
        .eq('is_active', true)
        .eq('profiles.is_complete', true);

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
