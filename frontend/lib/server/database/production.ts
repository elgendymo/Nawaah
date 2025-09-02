import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { BaseDatabaseClient } from './base';
import { DatabaseResult, UserData, ProfileData, AccessCodeRow as AccessCodeRowBase } from './types';
import { envConfig } from '../envConfig';
import { genId } from '@/lib/uuid';
import {
    AccessCodeRow as DbAccessCodeRow,
    UserRow,
} from '@/types/db';
import {
    AccessCodeSchema,
    UserSchema,
} from '@/types/schemas';
import { calculateProgress, getNextPhase } from './progressHelper';
import { ErrorMapper, DB_ERROR_CODES } from './errorCodes';

/* ========================
 * Helpers & Local Types
 * ====================== */

type Json = Record<string, unknown> | unknown[] | string | number | boolean | null;

interface SupabaseErrorLike {
    message: string;
    details?: string;
    hint?: string;
    code?: string;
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

const asOk = <T>(data: T): DatabaseResult<T> => ({ data, error: null });
const asErr = <T>(message: string): DatabaseResult<T> => ({ data: (null as unknown as T), error: { message } });

const isSupabaseErr = (e: unknown): e is SupabaseErrorLike =>
    typeof e === 'object' && e !== null && 'message' in e && typeof (e as any).message === 'string';

/** Normalize RPC response that might be:
 *  - a single row object
 *  - an array of one (or zero) row(s)
 *  - null/undefined
 */
function normalizeRpcRow<T = any>(data: unknown): T | null {
    if (data == null) return null;
    if (Array.isArray(data)) return (data.length ? (data[0] as T) : null);
    return data as T;
}

/** Access code DB → Base type mapper */
function mapAccessCodeRow(dbRow: DbAccessCodeRow): AccessCodeRowBase {
    return {
        id: String(dbRow.id),
        code: dbRow.code,
        useCount: dbRow.is_used ? 1 : 0,
        reusable: false,                 // not tracked in Supabase schema
        ownerUserId: dbRow.owner_user_id ?? null,
        revoked: false,                  // not tracked in Supabase schema
        expiresAt: null,                 // not tracked in Supabase schema
        lastUsedAt: dbRow.used_at ?? null,
        communityPoolId: dbRow.community_pool_id != null ? String(dbRow.community_pool_id) : null,
        isUsed: !!dbRow.is_used,
    };
}

/* ========================
 * Client
 * ====================== */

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

        // Minimal diagnostic (safe)
        // eslint-disable-next-line no-console
        console.log('Supabase client config:', {
            url: supabaseUrl,
            hasServiceKey: Boolean(supabaseKey),
        });

        return createClient(supabaseUrl, supabaseKey, {
            auth: { persistSession: false },
        });
    }

    /* ========================
     * Validation / Error shaping
     * ====================== */

    private validate<T>(data: unknown, schema: any, ctx: string): { ok: true; data: T } | { ok: false; err: Error } {
        const r = schema.safeParse(data);
        if (r.success) return { ok: true, data: r.data };
        return { ok: false, err: new Error(`Invalid data structure in ${ctx}`) };
    }

    private handleSupabaseError(error: unknown, context: string): Error {
        if (isSupabaseErr(error)) {
            // eslint-disable-next-line no-console
            console.error('Supabase error:', { context, ...error });
            const code = ErrorMapper.mapSupabaseError(error);
            const err = new Error(error.message ?? 'Database error');
            (err as any).code = code;
            return err;
        }
        if (error instanceof Error) {
            const code = ErrorMapper.mapGeneralError(error.message);
            const err = new Error(error.message);
            (err as any).code = code;
            return err;
        }
        const err = new Error('Unknown error');
        (err as any).code = DB_ERROR_CODES.UNKNOWN_ERROR;
        return err;
    }

    /* ========================
     * Access Codes
     * ====================== */

    async getAccessCode(code: string): Promise<DatabaseResult<AccessCodeRowBase | null>> {
        try {
            const normalized = code.trim().toLowerCase();
            const { data, error } = await this.supabaseClient.rpc('rpc_verify_claim_code', {
                _code: normalized,
                _claim: false,
            });

            if (error) {
                // fallback direct read (RLS safe under service role)
                const { data: row, error: fetchError } = await this.supabaseClient
                    .from('access_codes')
                    .select('*')
                    .eq('code', normalized)
                    .maybeSingle();

                if (fetchError) return asErr(this.handleSupabaseError(fetchError, 'getAccessCode.fallback').message);
                if (!row) return asOk<AccessCodeRowBase | null>(null);

                const v = this.validate<DbAccessCodeRow>(row, AccessCodeSchema, 'getAccessCode.fallback');
                if (!v.ok) return asErr(v.err.message);

                return asOk(mapAccessCodeRow(v.data));
            }

            const row = normalizeRpcRow<DbAccessCodeRow>(data);
            if (!row) return asOk<AccessCodeRowBase | null>(null);

            const v = this.validate<DbAccessCodeRow>(row, AccessCodeSchema, 'getAccessCode.rpc');
            if (!v.ok) return asErr(v.err.message);

            return asOk(mapAccessCodeRow(v.data));
        } catch (e) {
            return asErr(this.handleSupabaseError(e, 'getAccessCode').message);
        }
    }

    async claimAccessCode(code: string, userId: string): Promise<DatabaseResult<AccessCodeRowBase>> {
        try {
            const normalized = code.trim().toLowerCase();
            const { data, error } = await this.supabaseClient.rpc('rpc_verify_claim_code', {
                _code: normalized,
                _bind_user_id: userId,
                _claim: true,
            });

            if (error) {
                const msg = error.message ?? '';
                if (/invalid_code/i.test(msg)) return asErr('invalid_code');
                if (/already_used|code_already_used/i.test(msg)) return asErr('code_already_used');
                return asErr(this.handleSupabaseError(error, 'claimAccessCode').message);
            }

            const row = normalizeRpcRow<DbAccessCodeRow>(data);
            if (!row) return asErr('claim_failed');

            const v = this.validate<DbAccessCodeRow>(row, AccessCodeSchema, 'claimAccessCode.rpc');
            if (!v.ok) return asErr(v.err.message);

            return asOk(mapAccessCodeRow(v.data));
        } catch (e) {
            return asErr(this.handleSupabaseError(e, 'claimAccessCode').message);
        }
    }

    async markAccessCodeAsUsed(code: string): Promise<DatabaseResult<{ success: true }>> {
        try {
            const normalized = code.trim().toLowerCase();
            const { error } = await this.supabaseClient.rpc('rpc_verify_claim_code', {
                _code: normalized,
                _claim: true,
            });
            if (error) {
                const msg = error.message ?? '';
                if (/invalid_code/i.test(msg)) return asErr('invalid_code');
                if (/already_used|code_already_used/i.test(msg)) return asErr('code_already_used');
                return asErr('server_error');
            }
            return asOk({ success: true });
        } catch {
            return asErr('server_error');
        }
    }

    /* ========================
     * Users
     * ====================== */

    async createUser(email: string, communityPoolId: string | number, role: string = 'SEEKER'): Promise<DatabaseResult<UserRow>> {
        try {
            const now = new Date().toISOString();
            const { data, error } = await this.supabaseClient
                .from('users')
                .insert({
                    email: email?.trim().toLowerCase(),
                    community_pool_id: communityPoolId,
                    role,
                    is_active: true,
                    created_at: now,
                    updated_at: now,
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

            if (error) return asErr(this.handleSupabaseError(error, 'createUser').message);
            if (!data) return asErr('create_failed');

            const v = this.validate<UserRow>(data, UserSchema, 'createUser.select');
            if (!v.ok) return asErr(v.err.message);

            return asOk(v.data);
        } catch (e) {
            return asErr(this.handleSupabaseError(e, 'createUser').message);
        }
    }

    async createUserWithId(
        id: string | number,
        email: string,
        communityPoolId: string | number,
        role: string = 'SEEKER',
    ): Promise<DatabaseResult<UserData>> {
        try {
            const now = new Date().toISOString();
            const { data, error } = await this.supabaseClient
                .from('users')
                .insert({ id, email: email?.trim().toLowerCase(), community_pool_id: communityPoolId, role, created_at: now, updated_at: now })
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
                if (/duplicate|unique|exists/i.test(msg)) {
                    // try byId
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

                    // try byEmail
                    const byEmail = await this.supabaseClient
                        .from('users')
                        .select(`
              id, email,
              communityPoolId:community_pool_id,
              createdAt:created_at,
              updatedAt:updated_at
            `)
                        .eq('email', email?.trim().toLowerCase())
                        .maybeSingle();

                    if (byEmail.data) {
                        // ensure ping update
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
                        return asOk((patched.data ?? byEmail.data) as UserData);
                    }
                }
                return asErr(msg || 'createUserWithId failed');
            }

            if (!data) return asErr('createUserWithId failed');
            return asOk(data as UserData);
        } catch (e) {
            return asErr(String(e) ?? 'createUserWithId failed');
        }
    }

    async getUserByEmail(email: string): Promise<DatabaseResult<UserData | null>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('users')
                .select('id, email, role, community_pool_id')
                .eq('email', email?.trim().toLowerCase())
                .maybeSingle();

            if (error) return asErr(error.message);
            if (!data) return asOk(null);

            return asOk({
                id: data.id,
                email: data.email,
                role: data.role,
                communityPoolId: data.community_pool_id,
            } as UserData);
        } catch (e) {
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
            if (!data) return asOk(null);

            return asOk({
                id: data.id,
                email: data.email,
                role: data.role,
                communityPoolId: data.community_pool_id,
                isActive: data.is_active,
            } as UserData);
        } catch (e) {
            return asErr(String(e) ?? 'getUserById failed');
        }
    }

    async getUsersByCommunityPool(poolId: string | number): Promise<DatabaseResult<UserData[]>> {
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
            return asOk((data ?? []) as unknown as UserData[]);
        } catch (e) {
            return asErr(String(e) ?? 'getUsersByCommunityPool failed');
        }
    }

    async getUsersByAccessCode(accessCode: string): Promise<DatabaseResult<UserData[]>> {
        try {
            const normalized = accessCode.trim().toLowerCase();
            const { data, error } = await this.supabaseClient
                .from('access_codes')
                .select('community_pool_id')
                .eq('code', normalized)
                .maybeSingle();

            if (error) return asErr(error.message);
            if (!data?.community_pool_id) return asErr('invalid_code');

            const { data: users, error: uerr } = await this.supabaseClient
                .from('users')
                .select(`
          id, email,
          communityPoolId:community_pool_id,
          createdAt:created_at,
          updatedAt:updated_at
        `)
                .eq('community_pool_id', data.community_pool_id);

            if (uerr) return asErr(uerr.message);
            return asOk((users ?? []) as unknown as UserData[]);
        } catch (e) {
            return asErr(String(e) ?? 'getUsersByAccessCode failed');
        }
    }

    async upsertUserOnAuth(userId: string, email: string, communityPoolId?: string): Promise<DatabaseResult<UserData>> {
        try {
            const now = new Date().toISOString();
            const payload: Record<string, unknown> = {
                id: userId,
                email: email?.trim().toLowerCase(),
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
        } catch (e) {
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

            const now = new Date().toISOString();
            const { data: inserted, error: insertErr } = await this.supabaseClient
                .from('profiles')
                .insert({ id: genId(), user_id: userId, first_name: 'Unknown', is_complete: false, created_at: now, updated_at: now })
                .select('id, user_id')
                .maybeSingle();

            if (insertErr) return asErr(insertErr.message);
            return asOk({ id: inserted?.id, userId } as ProfileData);
        } catch (e) {
            return asErr(String(e) ?? 'ensureProfileExists failed');
        }
    }

    async setUserActiveStatus(userId: string, isActive: boolean): Promise<DatabaseResult<{ isActive: boolean }>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('users')
                .update({ is_active: isActive, updated_at: new Date().toISOString() })
                .eq('id', userId)
                .select('is_active')
                .maybeSingle();

            if (error) return asErr(error.message);
            return asOk({ isActive: data!.is_active });
        } catch (e) {
            return asErr(String(e) ?? 'setUserActiveStatus failed');
        }
    }

    /* ========================
     * Profiles
     * ====================== */

    async getProfileByUserId(userId: string | number): Promise<DatabaseResult<any>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('profiles')
                .select(PROFILE_SELECT_FIELDS)
                .eq('user_id', userId)
                .maybeSingle();

            if (error) return asErr(error.message);
            return asOk(data ? this.mapProfileRow(data) : null);
        } catch (e) {
            return asErr(String(e) ?? 'getProfileByUserId failed');
        }
    }

    async upsertProfilePhase1(userId: string | number, payload: any): Promise<DatabaseResult<any>> {
        try {
            const now = new Date().toISOString();
            for (const field of ['firstName', 'lastName', 'age', 'gender', 'city'] as const) {
                if (payload[field] === undefined || payload[field] === null || payload[field] === '') {
                    return asErr(`missing_${field}`);
                }
            }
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
                has_children: typeof payload.hasChildren === 'string' ? payload.hasChildren === 'true' : !!payload.hasChildren,
                wants_children: typeof payload.wantsChildren === 'string' ? payload.wantsChildren === 'true' : !!payload.wantsChildren,
                updated_at: now,
            };

            if (processed.age < 18 || processed.age > 100) return asErr('invalid_age');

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
                const insertData = {
                    id: genId(),
                    user_id: userId,
                    ...processed,
                    created_at: now,
                    // default ranks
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
        } catch (e) {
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
                deen_rank: payload.deenRank ?? null,
                family_rank: payload.familyRank ?? null,
                career_rank: payload.careerRank ?? null,
                financial_stability_rank: payload.financialStabilityRank ?? null,
                lifestyle_rank: payload.lifestyleRank ?? null,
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
                const insertData = {
                    id: genId(),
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
        } catch (e) {
            return asErr(String(e) ?? 'upsertProfilePhase2 failed');
        }
    }

    /* ========================
     * Pools & Health
     * ====================== */

    async getCommunityPoolById(poolId: string | number): Promise<DatabaseResult<any>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('community_pools')
                .select('id, name, location, description')
                .eq('id', poolId)
                .maybeSingle();
            if (error) return asErr(error.message);
            return asOk(data ?? null);
        } catch (e) {
            return asErr(String(e) ?? 'getCommunityPoolById failed');
        }
    }

    async healthCheck(): Promise<{ status: 'ok' | 'error'; database: 'sqlite' | 'supabase'; message?: string }> {
        try {
            const { error } = await this.supabaseClient.from('users').select('*', { count: 'exact', head: true });
            if (error) return { status: 'error', database: 'supabase', message: error.message };
            return { status: 'ok', database: 'supabase' };
        } catch (e) {
            return { status: 'error', database: 'supabase', message: String(e) ?? 'Unknown error' };
        }
    }

    /* ========================
     * Partner Preferences
     * ====================== */

    async getPartnerPreferences(userId: string | number): Promise<DatabaseResult<any>> {
        try {
            const result = await this.supabaseClient
                .from('partner_preferences')
                .select(PARTNER_PREFS_SELECT)
                .eq('user_id', userId)
                .maybeSingle();

            if (result.error && result.error.code !== 'PGRST116') return asErr(result.error.message);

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
        } catch (e) {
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
                age_min: payload.ageMin ?? null,
                age_max: payload.ageMax ?? null,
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
                const ins = await this.supabaseClient
                    .from('partner_preferences')
                    .insert({ id: genId(), ...preferencesData, created_at: new Date().toISOString() })
                    .select(PARTNER_PREFS_SELECT)
                    .maybeSingle();
                if (ins.error) return asErr(ins.error.message);
                return asOk(ins.data);
            }
        } catch (e) {
            return asErr(String(e) ?? 'upsertPartnerPreferences failed');
        }
    }

    /* ========================
     * Matching data
     * ====================== */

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
        } catch (e) {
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
        } catch (e) {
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
        } catch (e) {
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
        } catch (e) {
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
        } catch (e) {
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
        } catch (e) {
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
        } catch (e) {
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
        } catch (e) {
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
        } catch (e) {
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
        } catch (e) {
            return asErr(String(e) ?? 'updateMatchRound failed');
        }
    }

    async getAllCommunityPools(): Promise<DatabaseResult<any[]>> {
        try {
            const { data, error } = await this.supabaseClient.from('community_pools').select('id');
            if (error) return asErr(error.message);
            return asOk(data ?? []);
        } catch (e) {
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
        } catch (e) {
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
            if (!userRow || userRow.is_active === false) return { data: [], error: { message: 'account_suspended' } };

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
        } catch (e) {
            return asErr(String(e) ?? 'getMatchesForSeeker failed');
        }
    }

    async getMatchRoundInfo(userId: string): Promise<DatabaseResult<{ matchRound: number; lastRunAt: string | null }>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('match_rounds')
                .select('matchRound:match_round, lastRunAt:updated_at')
                .eq('seeker_id', userId)
                .maybeSingle();
            if (error) return asErr(error.message);
            return asOk({
                matchRound: data?.matchRound ?? 0,
                lastRunAt: data?.lastRunAt ?? null,
            });
        } catch (e) {
            return asErr(String(e) ?? 'getMatchRoundInfo failed');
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

    /* ========================
     * Access-code “always login” flow
     * ====================== */

    async verifyAccessCode(code: string): Promise<DatabaseResult<{ next: 'collect_contact' | 'phase1' | 'phase2' | 'dashboard'; authToken: string; progress: { contact: boolean; phase1: boolean; phase2: boolean }; userId: string; poolId?: string }>> {
        try {
            const normalized = code.trim().toLowerCase();

            // 1) Lookup via RPC (works if function exists), otherwise fallback table query
            const rpc = await this.supabaseClient.rpc('rpc_verify_claim_code', { _code: normalized, _claim: false });
            if (rpc.error && rpc.error.code && rpc.error.code !== 'PGRST202') {
                // real failure (permissions etc.)
                return { data: null as any, error: { message: 'server_error' } };
            }

            let row = normalizeRpcRow<DbAccessCodeRow>(rpc.data);
            if (!row) {
                const fb = await this.supabaseClient
                    .from('access_codes')
                    .select('*')
                    .eq('code', normalized)
                    .maybeSingle();
                if (fb.error) return asErr('server_error');
                row = fb.data as DbAccessCodeRow | null;
            }
            if (!row) return asErr('invalid_code');

            // 2) Issue a deterministic auth token backed by a stable user (owner_user_id)
            const authToken = await this.issueAuthTokenForCode(row);
            const userId = await this.userIdFromToken(authToken);

            // 3) Determine progress and next step based on stored data
            const userRes = await this.getUserById(userId);
            const email = userRes.data?.email ?? '';
            const hasRealEmail = !!email && !/@nawaah\.local$/i.test(email);

            const profileRes = await this.getProfileByUserId(userId);
            const profile = profileRes.data;

            // Ensure profile exists if not found
            if (!profile) {
                await this.ensureProfileExists(userId); // best-effort
            }

            const progress = calculateProgress(email, profile);
            const next = getNextPhase(progress);

            return asOk({
                next,
                authToken,
                progress,
                userId,
                poolId: row.community_pool_id ? String(row.community_pool_id) : undefined,
            });
        } catch (e) {
            const msg = (e as Error)?.message ?? '';
            if (/invalid_code/i.test(msg)) return asErr('invalid_code');
            if (/code_already_used/i.test(msg)) return asErr('code_already_used');
            return asErr('server_error');
        }
    }

    async getProfileStatus(userId: string | number): Promise<DatabaseResult<{ hasProfile: boolean; isComplete: boolean }>> {
        try {
            const profileResult = await this.getProfileByUserId(userId);
            if (profileResult.error) return asOk({ hasProfile: false, isComplete: false });
            const profile = profileResult.data;
            if (!profile) return asOk({ hasProfile: false, isComplete: false });
            return asOk({ hasProfile: true, isComplete: !!profile.isComplete });
        } catch (e) {
            return asErr((e as Error)?.message ?? 'profile_status_failed');
        }
    }

    async saveContactForCurrentUser({ token, email, phone }: { token: string; email: string; phone?: string }): Promise<DatabaseResult<{ success: true }>> {
        try {
            const userId = await this.userIdFromToken(token);
            
            // Update user contact information
            const { error: updateError } = await this.supabaseClient
                .from('users')
                .update({
                    email: email?.trim().toLowerCase() || null,
                    phone: phone?.trim() || null,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', userId);
            
            if (updateError) {
                console.error('Failed to update user contact:', updateError);
                return asErr(this.handleSupabaseError(updateError, 'saveContactForCurrentUser').message);
            }

            // Bind code → user (idempotent)
            const codeRow = await this.lookupCodeByUser(userId);
            if (codeRow?.code) {
                const { error: claimError } = await this.supabaseClient.rpc('rpc_verify_claim_code', {
                    _code: codeRow.code,
                    _bind_user_id: userId,
                    _claim: true,
                });
                
                if (claimError) {
                    console.error('Failed to claim code:', claimError);
                    // Non-fatal: contact info was saved, code claiming is secondary
                }
            }
            return asOk({ success: true });
        } catch (e) {
            console.error('saveContactForCurrentUser error:', e);
            return asErr((e as Error)?.message ?? 'contact_save_failed');
        }
    }

    async isUserActive(token: string) {
        const userId = await this.userIdFromToken(token);
        const { data } = await this.supabaseClient.from('users').select('is_active').eq('id', userId).maybeSingle();
        return data?.is_active !== false;
    }

    async userIdFromToken(token: string): Promise<string> {
        if (token.startsWith('nawaah_token:')) return token.replace('nawaah_token:', '');
        throw new Error('Invalid or expired token');
    }

    protected async issueAuthTokenForCode(row: any): Promise<string> {
        let userId = row?.owner_user_id as string | null;

        if (!userId) {
            userId = this.generateDeterministicUserId(row?.code);
            // ensure user exists (idempotent)
            const existing = await this.supabaseClient.from('users').select('id').eq('id', userId).maybeSingle();
            if (!existing.data) {
                const now = new Date().toISOString();
                const ins = await this.supabaseClient.from('users').insert({
                    id: userId,
                    email: `temp-${(row?.code ?? userId).toLowerCase()}@nawaah.local`,
                    community_pool_id: row?.community_pool_id ?? null,
                    is_active: true,
                    created_at: now,
                    updated_at: now,
                });
                if (ins.error && !/duplicate/i.test(ins.error.message ?? '')) {
                    throw new Error(`Failed to create user: ${ins.error.message}`);
                }
            }
            // bind access code to the owner user id (ignore updated_at if not present)
            await this.supabaseClient
                .from('access_codes')
                .update({ owner_user_id: userId })
                .eq('code', row?.code);
        }

        return `nawaah_token:${userId}`;
    }

    private generateDeterministicUserId(accessCode: string): string {
        if (!accessCode) return genId();
        const hash = this.hashString(accessCode.toLowerCase());
        // format pseudo-v4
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

    protected async lookupCodeByUser(userId: string) {
        // Access codes bind to owner_user_id (not user_id)
        const { data } = await this.supabaseClient
            .from('access_codes')
            .select('code')
            .eq('owner_user_id', userId)
            .maybeSingle();
        return data as { code: string } | null;
    }

    async close(): Promise<void> {
        // no-op
    }

    /* ========================
     * Row mapper
     * ====================== */
    protected mapProfileRow(row: any) {
        return row; // already camel-cased by SELECT aliases
    }
}