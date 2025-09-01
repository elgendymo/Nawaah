import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { BaseDatabaseClient } from './base';
import { DatabaseResult, UserData, ProfileData } from './types';
import { envConfig } from '../envConfig';
import { genId } from '@/lib/uuid';
import { 
  AccessCodeRow as DbAccessCodeRow, 
  UserRow
} from '@/types/db';
import { AccessCodeRow } from './types';
import {
  AccessCodeSchema,
  UserSchema
} from '@/types/schemas';

/** ---------- Helpers & Types ---------- **/

// Helper function to map from Supabase AccessCodeRow to interface expected by base class
function mapAccessCodeRow(dbRow: DbAccessCodeRow): AccessCodeRow {
  return {
    id: dbRow.id.toString(),
    code: dbRow.code,
    useCount: dbRow.is_used ? 1 : 0,
    reusable: false, // Supabase version doesn't track reusable flag
    ownerUserId: dbRow.owner_user_id,
    revoked: false, // Supabase version doesn't track revoked flag
    expiresAt: null, // Supabase version doesn't track expiration
    lastUsedAt: dbRow.used_at,
    communityPoolId: dbRow.community_pool_id?.toString() || null,
    isUsed: dbRow.is_used
  };
}

// Remove duplicate UserRow - using imported one from @/types/db

// Type for Supabase errors
interface SupabaseError {
  message: string;
  details?: string;
  hint?: string;
  code?: string;
}

// Type guard for Supabase errors
function isSupabaseError(error: unknown): error is SupabaseError {
  return (
    typeof error === 'object' && 
    error !== null && 
    'message' in error &&
    typeof (error as any).message === 'string'
  );
}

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

function asOk<T>(data: T): DatabaseResult<T> {
    return { data, error: null };
}
function asErr<T>(message: string): DatabaseResult<T> {
    return { data: (null as unknown as T), error: { message } };
}

/** ---------- Client ---------- **/

export class ProductionDatabaseClient extends BaseDatabaseClient {
    private _supabaseClient: SupabaseClient | null = null;

    constructor() {
        super();
    }

    private get supabaseClient(): SupabaseClient {
        if (!this._supabaseClient) {
            this._supabaseClient = this.initializeSupabaseConnection();
        }
        return this._supabaseClient;
    }

    private initializeSupabaseConnection(): SupabaseClient {
        const cfg = envConfig();
        const supabaseUrl = cfg.supabaseUrl || process.env.SUPABASE_URL;
        const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

        if (!supabaseUrl || !supabaseKey) {
            throw new Error('SUPABASE_SERVICE_ROLE_KEY is required for production');
        }

        // Temporary debug log
        // eslint-disable-next-line no-console
        console.log('Supabase client config:', {
            url: supabaseUrl,
            hasServiceKey: Boolean(supabaseKey),
        });

        return createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
    }

    /**
     * Type-safe validation of Supabase query responses with Zod
     */
    private validateResponse<T>(
        data: unknown, 
        schema: any, 
        context: string
    ): { success: true; data: T } | { success: false; error: Error } {
        try {
            const result = schema.safeParse(data);
            if (result.success) {
                return { success: true, data: result.data };
            } else {
                return { 
                    success: false, 
                    error: new Error(`Invalid data structure in ${context}. Please try again.`)
                };
            }
        } catch (err) {
            return { 
                success: false, 
                error: new Error(`Data validation failed for ${context}`)
            };
        }
    }

    /**
     * Type-safe error handling for Supabase operations
     */
    private handleSupabaseError(error: unknown, context: string): Error {
        if (isSupabaseError(error)) {
            // Log full error details for debugging, return user-friendly message
            console.error('Supabase error details:', {
                context,
                message: error.message,
                details: error.details,
                code: error.code,
                hint: error.hint
            });
            
            // Return user-friendly error messages
            if (error.message?.includes('duplicate key value')) {
                return new Error('This record already exists.');
            }
            if (error.message?.includes('foreign key constraint')) {
                return new Error('Invalid reference data.');
            }
            if (error.message?.includes('check constraint')) {
                return new Error('Invalid data values.');
            }
            
            return new Error('Database operation failed. Please try again.');
        } else if (error instanceof Error) {
            return error;
        } else {
            return new Error('An unexpected error occurred.');
        }
    }

    /**
     * Format successful DatabaseResult
     */
    private formatSuccess<T>(data: T): DatabaseResult<T> {
        return { data, error: null };
    }

    /**
     * Format error DatabaseResult
     */
    private formatError<T>(error: Error): DatabaseResult<T> {
        return { data: null as unknown as T, error };
    }

    /** ---------- Access Codes ---------- **/

    async getAccessCode(code: string): Promise<DatabaseResult<AccessCodeRow | null>> {
        try {
            const normalized = code.trim().toLowerCase();
            const args = { _code: normalized, _claim: false };
            
            const { data, error } = await this.supabaseClient.rpc('rpc_verify_claim_code', args);

            if (error) {
                const msg = error.message || '';

                // If the code was already claimed, fall back to direct lookup instead of
                // treating it as a hard error. This allows previously claimed codes to
                // be verified again (e.g. returning users).
                if (msg.includes('code_already_used')) {
                    const { data: existing, error: fetchError } = await this.supabaseClient
                        .from('access_codes')
                        .select('*')
                        .eq('code', normalized)
                        .maybeSingle();

                    if (fetchError) {
                        const handledFetchError = this.handleSupabaseError(fetchError, 'getAccessCodeFallback');
                        return this.formatError(handledFetchError);
                    }

                    if (!existing) {
                        return this.formatError(new Error('code_already_used'));
                    }

                    const validation = this.validateResponse<DbAccessCodeRow>(existing, AccessCodeSchema, 'getAccessCode');
                    if (!validation.success) {
                        return this.formatError(validation.error);
                    }

                    return this.formatSuccess(mapAccessCodeRow(validation.data));
                }

                const handledError = this.handleSupabaseError(error, 'getAccessCode');
                if (msg.includes('invalid_code')) {
                    return this.formatError(new Error('invalid_code'));
                }
                return this.formatError(handledError);
            }
            
            if (!data) {
                return this.formatSuccess<AccessCodeRow | null>(null);
            }

            // Validate the RPC response with Zod schema  
            const validation = this.validateResponse<DbAccessCodeRow>(data, AccessCodeSchema, 'getAccessCode');
            
            if (!validation.success) {
                return this.formatError(validation.error);
            }

            return this.formatSuccess(mapAccessCodeRow(validation.data));
        } catch (error: unknown) {
            return this.formatError(this.handleSupabaseError(error, 'getAccessCode'));
        }
    }

    async claimAccessCode(code: string, userId: string): Promise<DatabaseResult<AccessCodeRow>> {
        try {
            const normalized = code.trim().toLowerCase();
            const args = { _code: normalized, _bind_user_id: userId, _claim: true };
            
            const { data, error } = await this.supabaseClient.rpc('rpc_verify_claim_code', args);
            
            if (error) {
                const handledError = this.handleSupabaseError(error, 'claimAccessCode');
                const msg = error.message || '';
                
                // Return specific error types for business logic
                if (msg.includes('invalid_code')) {
                    return this.formatError(new Error('invalid_code'));
                }
                if (msg.includes('code_already_used')) {
                    return this.formatError(new Error('code_already_used'));
                }
                
                return this.formatError(handledError);
            }

            if (!data) {
                return this.formatError(new Error('No data returned from claim operation'));
            }

            // Validate the RPC response with Zod schema
            const validation = this.validateResponse<DbAccessCodeRow>(data, AccessCodeSchema, 'claimAccessCode');
            
            if (!validation.success) {
                return this.formatError(validation.error);
            }

            return this.formatSuccess(mapAccessCodeRow(validation.data));
        } catch (error: unknown) {
            return this.formatError(this.handleSupabaseError(error, 'claimAccessCode'));
        }
    }

    async markAccessCodeAsUsed(code: string): Promise<DatabaseResult<{ success: true }>> {
        try {
            const normalized = code.trim().toLowerCase();
            const args = { _code: normalized, _claim: true };
            // Temporary debug log
            // eslint-disable-next-line no-console
            console.log('markAccessCodeAsUsed args:', {
                keys: Object.keys(args),
                hasServiceKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
            });
            const { error } = await this.supabaseClient.rpc('rpc_verify_claim_code', args);
            if (error) {
                const msg = error.message || '';
                if (msg.includes('invalid_code')) return asErr('invalid_code');
                if (msg.includes('code_already_used')) return asErr('code_already_used');
                // eslint-disable-next-line no-console
                console.error('markAccessCodeAsUsed error:', {
                    status: (error as any).status,
                    code: error.code,
                    message: error.message,
                });
                return asErr('server_error');
            }
            return asOk({ success: true });
        } catch (e: unknown) {
            return asErr('server_error');
        }
    }

    /** ---------- Users ---------- **/

    async createUser(email: string, communityPoolId: number | string, role: string = 'SEEKER'): Promise<DatabaseResult<UserRow>> {
        try {
            const now = new Date().toISOString();
            const { data, error } = await this.supabaseClient
                .from('users')
                .insert({ 
                    email, 
                    community_pool_id: communityPoolId, 
                    role, 
                    is_active: true,
                    created_at: now, 
                    updated_at: now 
                })
                .select(`
                    id, email, phone,
                    community_pool_id,
                    is_active,
                    role,
                    created_at,
                    updated_at
                `)
                .maybeSingle();

            if (error) {
                return this.formatError(this.handleSupabaseError(error, 'createUser'));
            }
            
            if (!data) {
                return this.formatError(new Error('Failed to create user - no data returned'));
            }

            // Validate response with Zod schema
            const validation = this.validateResponse<UserRow>(data, UserSchema, 'createUser');
            
            if (!validation.success) {
                return this.formatError(validation.error);
            }

            return this.formatSuccess(validation.data);
        } catch (error: unknown) {
            return this.formatError(this.handleSupabaseError(error, 'createUser'));
        }
    }

    async createUserWithId(
        id: string | number,
        email: string,
        communityPoolId: number | string,
        role: string = 'SEEKER'
    ): Promise<DatabaseResult<UserData>> {
        try {
            const now = new Date().toISOString();
            const { data, error } = await this.supabaseClient
                .from('users')
                .insert({ id, email, community_pool_id: communityPoolId, role, created_at: now, updated_at: now })
                .select(`
          id, email,
          communityPoolId:community_pool_id,
          role,
          createdAt:created_at,
          updatedAt:updated_at
        `)
                .maybeSingle();

            if (error) {
                const msg = error.message ?? '';
                if (/duplicate|unique|already exists/i.test(msg)) {
                    // Return existing by id or email
                    const byId = await this.supabaseClient
                        .from('users')
                        .select(`
              id, email,
              communityPoolId:community_pool_id,
              createdAt:created_at,
              updatedAt:updated_at
            `)
                        .eq('id', id)
                        .maybeSingle();

                    if (byId.data) return asOk(byId.data as UserData);

                    const byEmail = await this.supabaseClient
                        .from('users')
                        .select(`
              id, email,
              communityPoolId:community_pool_id,
              createdAt:created_at,
              updatedAt:updated_at
            `)
                        .eq('email', email)
                        .maybeSingle();

                    if (byEmail.data) {
                        // Ensure updated_at is set (don't attempt to change id)
                        const patched = await this.supabaseClient
                            .from('users')
                            .update({ updated_at: now })
                            .eq('id', byEmail.data.id)
                            .select(`
                id, email,
                communityPoolId:community_pool_id,
                createdAt:created_at,
                updatedAt:updated_at
              `)
                            .maybeSingle();

                        if (patched.data) return asOk(patched.data as UserData);
                        return asOk(byEmail.data as UserData);
                    }
                }
                return asErr(msg || 'createUserWithId failed');
            }

            if (!data) return asErr('Failed to create user');
            return asOk(data as UserData);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'createUserWithId failed');
        }
    }

    async getUserByEmail(email: string): Promise<DatabaseResult<UserData | null>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('users')
                .select('id, email, role, community_pool_id')
                .eq('email', email)
                .maybeSingle();

            if (error) return asErr(error.message);
            if (data) {
                return asOk({
                    id: data.id,
                    email: data.email,
                    role: data.role,
                    communityPoolId: data.community_pool_id,
                } as UserData);
            }
            return asOk(null);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'getUserByEmail failed');
        }
    }

    async getUserById(id: string | number): Promise<DatabaseResult<UserData | null>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('users')
                .select('id, email, role, community_pool_id, is_active')
                .eq('id', id)
                .maybeSingle();

            if (error) return asErr(error.message);
            if (data) {
                return asOk({
                    id: data.id,
                    email: data.email,
                    role: data.role,
                    communityPoolId: data.community_pool_id,
                    isActive: data.is_active,
                } as UserData);
            }
            return asOk(null);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'getUserById failed');
        }
    }

    async getUsersByCommunityPool(poolId: number | string): Promise<DatabaseResult<UserData[]>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('users')
                .select(`
          id, email,
          communityPoolId:community_pool_id,
          createdAt:created_at,
          updatedAt:updated_at
        `)
                .eq('community_pool_id', poolId);

            if (error) return asErr(error.message);
            return asOk(((data ?? []) as unknown) as UserData[]);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'getUsersByCommunityPool failed');
        }
    }

    async getUsersByAccessCode(accessCode: string): Promise<DatabaseResult<UserData[]>> {
        try {
            const normalized = accessCode.trim().toLowerCase();
            // Temporary debug log
            // eslint-disable-next-line no-console
            console.log('getUsersByAccessCode debug:', { normalized });
            const { data: row, error: codeErr } = await this.supabaseClient.rpc('rpc_verify_claim_code', {
                _code: normalized,
                _claim: false,
            });

            if (codeErr) return asErr(codeErr.message);
            if (!row) return asErr('invalid_code');
            const accessCodeData: any = row;
            if (accessCodeData.use_count > 0) return asErr('code_already_used');

            const { data, error } = await this.supabaseClient
                .from('users')
                .select(`
          id, email,
          communityPoolId:community_pool_id,
          createdAt:created_at,
          updatedAt:updated_at
        `)
                .eq('community_pool_id', accessCodeData.community_pool_id);

            if (error) return asErr(error.message);
            return asOk(((data ?? []) as unknown) as UserData[]);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'getUsersByAccessCode failed');
        }
    }

    async upsertUserOnAuth(userId: string, email: string, communityPoolId?: string): Promise<DatabaseResult<UserData>> {
        try {
            const now = new Date().toISOString();
            const payload: any = {
                id: userId,
                email,
                is_active: true,
                updated_at: now,
            };
            if (communityPoolId) payload.community_pool_id = communityPoolId;
            const { data, error } = await this.supabaseClient
                .from('users')
                .upsert(payload, { onConflict: 'id' })
                .select(`id, email, communityPoolId:community_pool_id, isActive:is_active`)
                .maybeSingle();
            if (error) return asErr(error.message);
            if (!data) return asErr('upsert_failed');
            return asOk(data as UserData);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'upsertUserOnAuth failed');
        }
    }

    async ensureProfileExists(userId: string): Promise<DatabaseResult<ProfileData>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('profiles')
                .select('id, user_id')
                .eq('user_id', userId)
                .maybeSingle();
            if (error) return asErr(error.message);
            if (data) return asOk({ id: data.id, userId } as ProfileData);
            const { data: inserted, error: insertErr } = await this.supabaseClient
                .from('profiles')
                .insert({ user_id: userId, first_name: 'Unknown', is_complete: false })
                .select('id, user_id')
                .maybeSingle();
            if (insertErr) return asErr(insertErr.message);
            return asOk({ id: inserted?.id, userId } as ProfileData);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'ensureProfileExists failed');
        }
    }

    async setUserActiveStatus(userId: string, isActive: boolean): Promise<DatabaseResult<{ isActive: boolean }>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('users')
                .update({ is_active: isActive })
                .eq('id', userId)
                .select('is_active')
                .maybeSingle();
            if (error) return asErr(error.message);
            return asOk({ isActive: data!.is_active });
        } catch (e: unknown) {
            return asErr(String(e) ?? 'setUserActiveStatus failed');
        }
    }

    /** ---------- Profiles ---------- **/

    async getProfileByUserId(userId: string | number): Promise<DatabaseResult<any>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('profiles')
                .select(PROFILE_SELECT_FIELDS)
                .eq('user_id', userId)
                .maybeSingle();

            if (error) return asErr(error.message);
            return asOk(data ? this.mapProfileRow(data) : null);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'getProfileByUserId failed');
        }
    }

    async upsertProfilePhase1(userId: string | number, payload: any): Promise<DatabaseResult<any>> {
        try {
            const now = new Date().toISOString();

            // Validate required fields
            for (const field of ['firstName', 'lastName', 'age', 'gender', 'city']) {
                if (payload[field] === undefined || payload[field] === null || payload[field] === '') {
                    return asErr(`Required field '${field}' is missing or empty`);
                }
            }

            // Find existing profile
            const { data: existing } = await this.supabaseClient
                .from('profiles')
                .select('id')
                .eq('user_id', userId)
                .maybeSingle();

            const processed = {
                first_name: String(payload.firstName).trim(),
                last_name: String(payload.lastName).trim(),
                age: typeof payload.age === 'string' ? parseInt(payload.age, 10) : payload.age,
                gender: String(payload.gender).trim(),
                city: String(payload.city).trim(),
                bio: payload.bio ? String(payload.bio).trim() : null,
                willing_to_relocate: payload.willingToRelocate ?? null,
                prayer_frequency: payload.prayerFrequency ?? null,
                hijab_view: payload.hijabView ?? null,
                education_level: payload.educationLevel ?? null,
                smoking_view: payload.smokingView ?? null,
                has_children:
                    payload.hasChildren === undefined || payload.hasChildren === null
                        ? false
                        : typeof payload.hasChildren === 'string'
                            ? payload.hasChildren === 'true'
                            : Boolean(payload.hasChildren),
                wants_children:
                    payload.wantsChildren === undefined || payload.wantsChildren === null
                        ? false
                        : typeof payload.wantsChildren === 'string'
                            ? payload.wantsChildren === 'true'
                            : Boolean(payload.wantsChildren),
                updated_at: now,
            };

            if (processed.age < 18 || processed.age > 100) {
                return asErr('Age must be between 18 and 100');
            }

            if (existing) {
                const upd = await this.supabaseClient
                    .from('profiles')
                    .update(processed)
                    .eq('user_id', userId)
                    .select(PROFILE_SELECT_FIELDS)
                    .maybeSingle();

                if (upd.error) return asErr(upd.error.message);
                return asOk(upd.data ? this.mapProfileRow(upd.data) : null);
            } else {
                const explicitId = genId();
                const insertData = {
                    id: explicitId,
                    user_id: userId,
                    ...processed,
                    created_at: now,
                    // required default rankings
                    deen_rank: 1,
                    family_rank: 2,
                    career_rank: 3,
                    financial_stability_rank: 4,
                    lifestyle_rank: 5,
                    is_complete: false,
                };

                const ins = await this.supabaseClient
                    .from('profiles')
                    .insert(insertData)
                    .select(PROFILE_SELECT_FIELDS)
                    .maybeSingle();

                if (ins.error) return asErr(ins.error.message);
                return asOk(ins.data ? this.mapProfileRow(ins.data) : null);
            }
        } catch (e: unknown) {
            return asErr(String(e) ?? 'upsertProfilePhase1 failed');
        }
    }

    async upsertProfilePhase2(userId: string | number, payload: any): Promise<DatabaseResult<any>> {
        try {
            const now = new Date().toISOString();

            const { data: existing } = await this.supabaseClient
                .from('profiles')
                .select('id')
                .eq('user_id', userId)
                .maybeSingle();

            const updatePayload = {
                deen_rank: payload.deenRank != null ? payload.deenRank : null,
                family_rank: payload.familyRank != null ? payload.familyRank : null,
                career_rank: payload.careerRank != null ? payload.careerRank : null,
                financial_stability_rank: payload.financialStabilityRank != null ? payload.financialStabilityRank : null,
                lifestyle_rank: payload.lifestyleRank != null ? payload.lifestyleRank : null,
                is_complete: true,
                completed_at: now,
                updated_at: now,
            };

            if (existing) {
                const upd = await this.supabaseClient
                    .from('profiles')
                    .update(updatePayload)
                    .eq('user_id', userId)
                    .select(PROFILE_SELECT_FIELDS)
                    .maybeSingle();

                if (upd.error) return asErr(upd.error.message);
                return asOk(upd.data ? this.mapProfileRow(upd.data) : null);
            } else {
                const explicitId = genId();
                const insertData = {
                    id: explicitId,
                    user_id: userId,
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
                    ...updatePayload,
                };

                const ins = await this.supabaseClient
                    .from('profiles')
                    .insert(insertData)
                    .select(PROFILE_SELECT_FIELDS)
                    .maybeSingle();

                if (ins.error) return asErr(ins.error.message);
                return asOk(ins.data ? this.mapProfileRow(ins.data) : null);
            }
        } catch (e: unknown) {
            return asErr(String(e) ?? 'upsertProfilePhase2 failed');
        }
    }

    /** ---------- Pools & Health ---------- **/

    async getCommunityPoolById(poolId: number | string): Promise<DatabaseResult<any>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('community_pools')
                .select('id, name, location, description')
                .eq('id', poolId)
                .maybeSingle();

            if (error) return asErr(error.message);
            return asOk(data ?? null);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'getCommunityPoolById failed');
        }
    }

    async healthCheck(): Promise<{ status: 'ok' | 'error'; database: 'sqlite' | 'supabase'; message?: string }> {
        try {
            const { error } = await this.supabaseClient
                .from('users')
                .select('*', { count: 'exact', head: true });

            if (error) return { status: 'error', database: 'supabase', message: error.message };
            return { status: 'ok', database: 'supabase' };
        } catch (e: unknown) {
            return { status: 'error', database: 'supabase', message: String(e) ?? 'Unknown error' };
        }
    }

    /** ---------- Partner Preferences ---------- **/

    async getPartnerPreferences(userId: string | number): Promise<DatabaseResult<any>> {
        try {
            const result = await this.supabaseClient
                .from('partner_preferences')
                .select(PARTNER_PREFS_SELECT)
                .eq('user_id', userId)
                .maybeSingle();

            if (result.error && result.error.code !== 'PGRST116') {
                return asErr(result.error.message);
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

            return asOk(data);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'getPartnerPreferences failed');
        }
    }

    async upsertPartnerPreferences(userId: string | number, payload: any): Promise<DatabaseResult<any>> {
        try {
            const existing = await this.supabaseClient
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

            if (existing.data) {
                const upd = await this.supabaseClient
                    .from('partner_preferences')
                    .update(preferencesData)
                    .eq('user_id', userId)
                    .select(PARTNER_PREFS_SELECT)
                    .maybeSingle();

                if (upd.error) return asErr(upd.error.message);
                return asOk(upd.data);
            } else {
                const explicitId = genId();
                const ins = await this.supabaseClient
                    .from('partner_preferences')
                    .insert({ id: explicitId, ...preferencesData, created_at: new Date().toISOString() })
                    .select(PARTNER_PREFS_SELECT)
                    .maybeSingle();

                if (ins.error) return asErr(ins.error.message);
                return asOk(ins.data);
            }
        } catch (e: unknown) {
            return asErr(String(e) ?? 'upsertPartnerPreferences failed');
        }
    }

    /** ---------- Matching data ---------- **/

    async getMatchingCandidates(filters: { communityPoolId: string; seekerId: string; gender: string }): Promise<DatabaseResult<any[]>> {
        try {
            const result = await this.supabaseClient
                .from('profiles')
                .select(`
          userId:user_id,
          age, city, gender,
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

            if (result.error) return asErr(result.error.message);
            return asOk(result.data || []);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'getMatchingCandidates failed');
        }
    }

    async getProfileForMatching(userId: string): Promise<DatabaseResult<any>> {
        try {
            const result = await this.supabaseClient
                .from('profiles')
                .select(`
          userId:user_id,
          age, city, gender,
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
                .maybeSingle();

            if (result.error) return asErr(result.error.message);
            return asOk(result.data ?? null);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'getProfileForMatching failed');
        }
    }

    async getCandidatePreferences(userIds: string[]): Promise<DatabaseResult<any[]>> {
        try {
            const result = await this.supabaseClient
                .from('partner_preferences')
                .select(PARTNER_PREFS_SELECT)
                .in('user_id', userIds);

            if (result.error) return asErr(result.error.message);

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

            return asOk(prefs);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'getCandidatePreferences failed');
        }
    }

    async insertMatchHistory(match: {
        id: string;
        seekerId: string;
        candidateId: string;
        matchRound: number;
        score: number;
        reasons: string;
        timestamp: string;
    }): Promise<DatabaseResult<any>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('match_history')
                .insert({
                    id: match.id,
                    seeker_id: match.seekerId,
                    candidate_id: match.candidateId,
                    match_round: match.matchRound,
                    compatibility_score: match.score,
                    reasons: match.reasons,
                    created_at: match.timestamp,
                })
                .select('id')
                .maybeSingle();

            if (error) return asErr(error.message);
            return asOk(data);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'insertMatchHistory failed');
        }
    }

    async getMaxMatchRound(seekerId: string): Promise<DatabaseResult<number>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('match_history')
                .select('matchRound:match_round')
                .eq('seeker_id', seekerId)
                .order('match_round', { ascending: false })
                .limit(1)
                .maybeSingle();

            if (error) return asErr(error.message);
            return asOk((data?.matchRound as number) || 0);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'getMaxMatchRound failed');
        }
    }

    async getUserCommunityPool(userId: string): Promise<DatabaseResult<string>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('users')
                .select('communityPoolId:community_pool_id')
                .eq('id', userId)
                .maybeSingle();

            if (error) return asErr(error.message);
            return asOk((data?.communityPoolId as string) ?? null);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'getUserCommunityPool failed');
        }
    }

    async getCandidatePreferencesSingle(userId: string): Promise<DatabaseResult<any>> {
        try {
            const result = await this.supabaseClient
                .from('partner_preferences')
                .select(PARTNER_PREFS_SELECT)
                .eq('user_id', userId)
                .maybeSingle();

            if (result.error) return asErr(result.error.message);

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

            return asOk(data);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'getCandidatePreferencesSingle failed');
        }
    }

    async insertMatchRecord(match: any): Promise<DatabaseResult<any>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('matches')
                .insert(match)
                .select('id')
                .maybeSingle();

            if (error) return asErr(error.message);
            return asOk(data);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'insertMatchRecord failed');
        }
    }

    async insertMatchExplanation(explanation: any): Promise<DatabaseResult<any>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('match_explanations')
                .insert(explanation)
                .select('id')
                .maybeSingle();

            if (error) return asErr(error.message);
            return asOk(data);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'insertMatchExplanation failed');
        }
    }

    async updateMatchRound(seekerId: string, round: number): Promise<DatabaseResult<any>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('match_rounds')
                .upsert({
                    seeker_id: seekerId,
                    match_round: round,
                    updated_at: new Date().toISOString(),
                })
                .select('matchRound:match_round')
                .maybeSingle();

            if (error) return asErr(error.message);
            return asOk(data);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'updateMatchRound failed');
        }
    }

    async getAllCommunityPools(): Promise<DatabaseResult<any[]>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('community_pools')
                .select('id');

            if (error) return asErr(error.message);
            return asOk(data ?? []);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'getAllCommunityPools failed');
        }
    }

    async getActiveSeekers(): Promise<DatabaseResult<any[]>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('users')
                .select(`
          id,
          communityPoolId:community_pool_id,
          profiles!inner(isComplete:is_complete)
        `)
                .eq('is_active', true)
                .eq('profiles.is_complete', true);

            if (error) return asErr(error.message);
            return asOk(data ?? []);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'getActiveSeekers failed');
        }
    }

    async getMatchesForSeeker(userId: string): Promise<DatabaseResult<any[]>> {
        try {
            const { data: userRow, error: userErr } = await this.supabaseClient
                .from('users')
                .select('is_active')
                .eq('id', userId)
                .maybeSingle();
            if (userErr) return asErr(userErr.message);
            if (!userRow || userRow.is_active === false) {
                return { data: [], error: { message: 'account_suspended' } };
            }

            const { data, error } = await this.supabaseClient
                .from('matches')
                .select(`
          id,
          seekerId:seeker_id,
          candidateId:candidate_id,
          matchRound:match_round,
          status,
          compatibilityScorePct:compatibility_score_pct,
          createdAt:created_at,
          profiles:profiles!matches_candidate_id_fkey (
            firstName:first_name,
            lastName:last_name,
            age,
            city,
            gender
          )
        `)
                .eq('seeker_id', userId)
                .order('match_round', { ascending: false })
                .order('compatibility_score_pct', { ascending: false })
                .order('created_at', { ascending: false });

            if (error) return asErr(error.message);

            const matches = (data ?? []).map((row: any) => ({
                id: row.id,
                seekerId: row.seekerId,
                candidateId: row.candidateId,
                matchRound: row.matchRound,
                status: row.status,
                compatibilityScorePct: row.compatibilityScorePct,
                createdAt: row.createdAt,
                firstName: row.profiles?.firstName,
                lastName: row.profiles?.lastName,
                age: row.profiles?.age,
                city: row.profiles?.city,
                gender: row.profiles?.gender,
            }));

            return asOk(matches);
        } catch (e: unknown) {
            return asErr(String(e) ?? 'getMatchesForSeeker failed');
        }
    }

    async verifyAccessCode(code: string): Promise<DatabaseResult<any>> {
        try {
            const r = await this.supabaseClient.rpc('rpc_verify_claim_code', {
                _code: code.trim().toLowerCase(),
                _claim: false,
            });
            if (r.error) return { data: null, error: { message: 'server_error' } };
            
            const accessCodeData = r.data?.[0];
            if (!accessCodeData) {
                return { data: null, error: { message: 'invalid_code' } };
            }
            
            const isUsed = accessCodeData.is_used ?? false;
            const authToken = await this.issueAuthTokenForCode(accessCodeData);
            
            if (!isUsed) {
                return { data: { next: 'collect_contact', authToken }, error: null };
            }
            
            // For used codes, check the user's profile completion status
            try {
                const userId = await this.userIdFromToken(authToken);
                const profileResult = await this.getProfileByUserId(userId);
                
                if (profileResult.error || !profileResult.data) {
                    // No profile found - ensure we create one
                    await this.ensureProfileExists(userId);
                    return { data: { next: 'phase1', authToken }, error: null };
                }
                
                const profile = profileResult.data;
                
                // Check if contact info exists - we get email from the user record, not profile
                const userResult = await this.getUserById(userId);
                const userEmail = userResult.data?.email;
                
                // If email is still temporary, redirect to collect contact
                if (!userEmail || userEmail.includes('@nawaah.local')) {
                    return { data: { next: 'collect_contact', authToken }, error: null };
                }
                
                // Check if profile is marked as complete (this gets set to true when phase2 is completed)
                if (profile.isComplete) {
                    return { data: { next: 'dashboard', authToken }, error: null };
                }
                
                // Check if phase1 info exists
                if (!profile.firstName || !profile.lastName || !profile.age || !profile.city || !profile.gender) {
                    return { data: { next: 'phase1', authToken }, error: null };
                }
                
                // If phase1 is complete but profile is not marked complete, go to phase2
                return { data: { next: 'phase2', authToken }, error: null };
            } catch (profileError) {
                // If we can't check profile status, ensure profile exists and start from phase1
                try {
                    const userId = await this.userIdFromToken(authToken);
                    await this.ensureProfileExists(userId);
                } catch {
                    // Ignore profile creation errors
                }
                return { data: { next: 'phase1', authToken }, error: null };
            }
        } catch (err: unknown) {
            const msg = String(err) || '';
            if (msg.includes('invalid_code')) return { data: null, error: { message: 'invalid_code' } };
            if (msg.includes('code_already_used')) return { data: null, error: { message: 'code_already_used' } };
            return { data: null, error: { message: 'server_error' } };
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
            
            // Use the database's isComplete field which gets set to true when phase2 is completed
            const isComplete = profile.isComplete || false;
            
            return { data: { hasProfile: true, isComplete }, error: null };
        } catch (error) {
            return { data: null, error: { message: error instanceof Error ? error.message : 'Unknown error' } };
        }
    }

    async saveContactForCurrentUser({ token, email, phone }: { token: string; email: string; phone?: string }): Promise<DatabaseResult<any>> {
        try {
            const userId = await this.userIdFromToken(token);
            await this.supabaseClient
                .from('users')
                .update({
                    email: email?.trim().toLowerCase() || null,
                    phone: phone?.trim() || null,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', userId);
            const codeRow = await this.lookupCodeByUser(userId);
            if (codeRow) {
                await this.supabaseClient.rpc('rpc_verify_claim_code', {
                    _code: codeRow.code,
                    _bind_user_id: userId,
                    _claim: true,
                });
            }
            return { data: { success: true }, error: null };
        } catch (error) {
            return { data: null, error: { message: error instanceof Error ? error.message : 'Unknown error' } };
        }
    }


    async isUserActive(token: string) {
        const userId = await this.userIdFromToken(token);
        const { data } = await this.supabaseClient
            .from('users')
            .select('is_active')
            .eq('id', userId)
            .maybeSingle();
        return data?.is_active !== false;
    }

    async userIdFromToken(token: string): Promise<string> {
        // Extract user ID from our simple token format
        if (token.startsWith('nawaah_token:')) {
            return token.replace('nawaah_token:', '');
        }
        // Fallback for invalid tokens - this should not happen in normal flow
        throw new Error('Invalid or expired token');
    }

    protected async issueAuthTokenForCode(row: any): Promise<string> {
        // Create a simple token that encodes the user ID
        // In production, this should be a proper JWT with signing
        let userId = row?.owner_user_id;
        
        // If no owner_user_id exists, we need to create or find the consistent user for this access code
        if (!userId) {
            // For consistent user identity, generate a deterministic UUID based on the access code
            // This ensures the same access code always maps to the same user
            userId = this.generateDeterministicUserId(row?.code);
            
            // Check if this user already exists
            const { data: existingUser } = await this.supabaseClient
                .from('users')
                .select('id')
                .eq('id', userId)
                .maybeSingle();
            
            if (!existingUser) {
                // Create a minimal user record with deterministic ID
                const { error } = await this.supabaseClient
                    .from('users')
                    .insert({
                        id: userId,
                        email: `temp-${row?.code?.toLowerCase() || userId}@nawaah.local`,
                        community_pool_id: row?.community_pool_id || 1,
                        created_at: new Date().toISOString(),
                        updated_at: new Date().toISOString()
                    });
                    
                if (error && !error.message.includes('duplicate key')) {
                    throw new Error(`Failed to create user: ${error.message}`);
                }
            }
            
            // Update the access code to associate it with the consistent user
            await this.supabaseClient
                .from('access_codes')
                .update({ 
                    owner_user_id: userId,
                    updated_at: new Date().toISOString()
                })
                .eq('code', row?.code);
        }
        
        return `nawaah_token:${userId}`;
    }

    /**
     * Generate a deterministic user ID based on access code
     * This ensures the same access code always maps to the same user
     */
    private generateDeterministicUserId(accessCode: string): string {
        if (!accessCode) {
            return genId(); // Fallback for invalid codes
        }
        
        // Create a consistent UUID based on the access code
        // Using a simple hash-based approach for deterministic UUID generation
        const hash = this.hashString(accessCode.toLowerCase());
        
        // Format as UUID v4 style (with proper format but deterministic content)
        return [
            hash.substring(0, 8),
            hash.substring(8, 12),
            '4' + hash.substring(13, 16), // UUID v4 indicator
            '8' + hash.substring(17, 20), // UUID variant indicator  
            hash.substring(20, 32)
        ].join('-');
    }

    /**
     * Simple hash function for deterministic ID generation
     */
    private hashString(str: string): string {
        let hash = 0;
        if (str.length === 0) return '00000000000000000000000000000000';
        
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32bit integer
        }
        
        // Convert to hex and pad to 32 characters
        const hex = Math.abs(hash).toString(16);
        const padded = '0'.repeat(32 - hex.length) + hex;
        
        return padded.substring(0, 32);
    }

    protected async lookupCodeByUser(userId: string) {
        const { data } = await this.supabaseClient
            .from('access_codes')
            .select('code')
            .eq('user_id', userId)
            .maybeSingle();
        return data;
    }

    async close(): Promise<void> {
        // no-op for Supabase client
    }

    /** ---------- Row mappers ---------- **/
    // Must be protected or public to be compatible with BaseDatabaseClient (not private).
    protected mapProfileRow(row: any) {
        // Row already camelCased via SELECT aliases; keep as-is for now
        return row;
    }
}