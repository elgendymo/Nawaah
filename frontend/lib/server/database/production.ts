import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { BaseDatabaseClient } from './base';
import { DatabaseResult, AccessCodeData, UserData } from './types';
import { envConfig } from '../envConfig';
import { randomUUID } from 'crypto';

/** ---------- Helpers & Types ---------- **/

type CommunityPoolMini = {
    id: string;
    name: string;
    location: string;
    description: string | null;
};

type AccessCodeRow = {
    id: string;
    code: string;
    communityPoolId: string | null;
    isUsed: boolean | null;
    pool?: CommunityPoolMini | null;
};

type UserRow = {
    id: string;
    email: string;
    communityPoolId?: string | null;
    createdAt?: string;
    updatedAt?: string;
};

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
    private supabaseClient: SupabaseClient;

    constructor() {
        super();
        this.supabaseClient = this.initializeSupabaseConnection();
    }

    private initializeSupabaseConnection(): SupabaseClient {
        const cfg = envConfig();
        const supabaseUrl =
            cfg.supabaseUrl || process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
        const supabaseKey =
            cfg.serviceKey ||
            process.env.SUPABASE_SERVICE_ROLE_KEY ||
            process.env.SUPABASE_ANON_KEY ||
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

        if (!supabaseUrl || !supabaseKey) {
            throw new Error('Supabase credentials are required for production');
        }

        return createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
    }

    /** ---------- Access Codes ---------- **/

    async getAccessCode(code: string): Promise<DatabaseResult<AccessCodeData | null>> {
        try {
            // Exact match; alias snake_case → camelCase
            const { data, error } = await this.supabaseClient
                .from('access_codes')
                .select(`
          id, code,
          communityPoolId:community_pool_id,
          isUsed:is_used,
          pool:community_pools ( id, name, location, description )
        `)
                .eq('code', code)
                .maybeSingle();

            if (error) return asErr(error.message);
            if (!data) return asOk(null);

            const poolObj = Array.isArray((data as any).pool)
                ? ((data as any).pool[0]
                    ? {
                        id: Number((data as any).pool[0].id),
                        name: String((data as any).pool[0].name),
                        location: String((data as any).pool[0].location),
                        description:
                            (data as any).pool[0].description === null
                                ? undefined
                                : String((data as any).pool[0].description),
                    }
                    : undefined)
                : (data as any).pool
                    ? {
                        id: Number((data as any).pool.id),
                        name: String((data as any).pool.name),
                        location: String((data as any).pool.location),
                        description:
                            (data as any).pool.description === null
                                ? undefined
                                : String((data as any).pool.description),
                    }
                    : undefined;

            const accessCodeData: AccessCodeData = {
                id: Number(data.id),
                code: String(data.code),
                isUsed: data.isUsed ?? false,
                communityPools: poolObj,
            };

            return asOk(accessCodeData);
        } catch (e: any) {
            return asErr(e.message ?? 'getAccessCode failed');
        }
    }

    async claimAccessCode(code: string): Promise<DatabaseResult<AccessCodeData>> {
        try {
            // Fetch first to confirm existence and pool
            const { data: found, error: findErr } = await this.supabaseClient
                .from('access_codes')
                .select(`
          id, code,
          communityPoolId:community_pool_id,
          isUsed:is_used,
          pool:community_pools ( id, name, location, description )
        `)
                .eq('code', code)
                .maybeSingle();

            if (findErr) return asErr(findErr.message);
            if (!found) return asErr('Access code not found');

            // If already used, return idempotently
            if (found.isUsed) {
                const poolObj = Array.isArray((found as any).pool)
                    ? ((found as any).pool[0]
                        ? {
                            id: Number((found as any).pool[0].id),
                            name: String((found as any).pool[0].name),
                            location: String((found as any).pool[0].location),
                            description:
                                (found as any).pool[0].description === null
                                    ? undefined
                                    : String((found as any).pool[0].description),
                        }
                        : undefined)
                    : (found as any).pool
                        ? {
                            id: Number((found as any).pool.id),
                            name: String((found as any).pool.name),
                            location: String((found as any).pool.location),
                            description:
                                (found as any).pool.description === null
                                    ? undefined
                                    : String((found as any).pool.description),
                        }
                        : undefined;

                const accessCodeData: AccessCodeData = {
                    id: Number(found.id),
                    code: String(found.code),
                    isUsed: true,
                    communityPools: poolObj,
                };
                return asOk(accessCodeData);
            }

            // Mark as used
            const now = new Date().toISOString();
            const { data, error } = await this.supabaseClient
                .from('access_codes')
                .update({ is_used: true, used_at: now })
                .eq('id', found.id)
                .select(`
          id, code,
          communityPoolId:community_pool_id,
          isUsed:is_used,
          pool:community_pools ( id, name, location, description )
        `)
                .maybeSingle();

            if (error) return asErr(error.message);
            if (!data) return asErr('Failed to claim access code');

            const poolObj = Array.isArray((data as any).pool)
                ? ((data as any).pool[0]
                    ? {
                        id: Number((data as any).pool[0].id),
                        name: String((data as any).pool[0].name),
                        location: String((data as any).pool[0].location),
                        description:
                            (data as any).pool[0].description === null
                                ? undefined
                                : String((data as any).pool[0].description),
                    }
                    : undefined)
                : (data as any).pool
                    ? {
                        id: Number((data as any).pool.id),
                        name: String((data as any).pool.name),
                        location: String((data as any).pool.location),
                        description:
                            (data as any).pool.description === null
                                ? undefined
                                : String((data as any).pool.description),
                    }
                    : undefined;

            const accessCodeData: AccessCodeData = {
                id: Number(data.id),
                code: String(data.code),
                isUsed: true,
                communityPools: poolObj,
            };
            return asOk(accessCodeData);
        } catch (e: any) {
            return asErr(e.message ?? 'claimAccessCode failed');
        }
    }

    async markAccessCodeAsUsed(codeId: string | number): Promise<DatabaseResult<{ success: true }>> {
        try {
            const now = new Date().toISOString();
            const { error } = await this.supabaseClient
                .from('access_codes')
                .update({ is_used: true, used_at: now })
                .eq('id', codeId)
                .select('id')
                .maybeSingle();

            if (error) return asErr(error.message);
            return asOk({ success: true });
        } catch (e: any) {
            return asErr(e.message ?? 'markAccessCodeAsUsed failed');
        }
    }

    /** ---------- Users ---------- **/

    async createUser(email: string, communityPoolId: number | string): Promise<DatabaseResult<UserData>> {
        try {
            const now = new Date().toISOString();
            const { data, error } = await this.supabaseClient
                .from('users')
                .insert({ email, community_pool_id: communityPoolId, created_at: now, updated_at: now })
                .select(`
          id, email,
          communityPoolId:community_pool_id,
          createdAt:created_at,
          updatedAt:updated_at
        `)
                .maybeSingle();

            if (error) return asErr(error.message);
            if (!data) return asErr('Failed to create user');
            return asOk(data as UserData);
        } catch (e: any) {
            return asErr(e.message ?? 'createUser failed');
        }
    }

    async createUserWithId(
        id: string | number,
        email: string,
        communityPoolId: number | string
    ): Promise<DatabaseResult<UserData>> {
        try {
            const now = new Date().toISOString();
            const { data, error } = await this.supabaseClient
                .from('users')
                .insert({ id, email, community_pool_id: communityPoolId, created_at: now, updated_at: now })
                .select(`
          id, email,
          communityPoolId:community_pool_id,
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
        } catch (e: any) {
            return asErr(e.message ?? 'createUserWithId failed');
        }
    }

    async getUserByEmail(email: string): Promise<DatabaseResult<UserData | null>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('users')
                .select('id, email')
                .eq('email', email)
                .maybeSingle();

            if (error) return asErr(error.message);
            return asOk((data as UserData) ?? null);
        } catch (e: any) {
            return asErr(e.message ?? 'getUserByEmail failed');
        }
    }

    async getUserById(id: string | number): Promise<DatabaseResult<UserData | null>> {
        try {
            const { data, error } = await this.supabaseClient
                .from('users')
                .select('id, email')
                .eq('id', id)
                .maybeSingle();

            if (error) return asErr(error.message);
            return asOk((data as UserData) ?? null);
        } catch (e: any) {
            return asErr(e.message ?? 'getUserById failed');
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
        } catch (e: any) {
            return asErr(e.message ?? 'getUsersByCommunityPool failed');
        }
    }

    async getUsersByAccessCode(accessCode: string): Promise<DatabaseResult<UserData[]>> {
        try {
            // Load access code info (exact match)
            const { data: code, error: codeErr } = await this.supabaseClient
                .from('access_codes')
                .select(`
          id, code,
          communityPoolId:community_pool_id,
          isUsed:is_used
        `)
                .eq('code', accessCode)
                .maybeSingle();

            if (codeErr) return asErr(codeErr.message);
            if (!code) return asOk([]); // not found
            if (!code.isUsed) return asOk([]); // not yet used → no members to show

            const { data, error } = await this.supabaseClient
                .from('users')
                .select(`
          id, email,
          communityPoolId:community_pool_id,
          createdAt:created_at,
          updatedAt:updated_at
        `)
                .eq('community_pool_id', code.communityPoolId);

            if (error) return asErr(error.message);
            return asOk(((data ?? []) as unknown) as UserData[]);
        } catch (e: any) {
            return asErr(e.message ?? 'getUsersByAccessCode failed');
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
        } catch (e: any) {
            return asErr(e.message ?? 'getProfileByUserId failed');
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
                const explicitId = randomUUID();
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
        } catch (e: any) {
            return asErr(e.message ?? 'upsertProfilePhase1 failed');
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
                const explicitId = randomUUID();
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
        } catch (e: any) {
            return asErr(e.message ?? 'upsertProfilePhase2 failed');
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
        } catch (e: any) {
            return asErr(e.message ?? 'getCommunityPoolById failed');
        }
    }

    async healthCheck(): Promise<{ status: 'ok' | 'error'; database: 'sqlite' | 'supabase'; message?: string }> {
        try {
            const { error } = await this.supabaseClient
                .from('users')
                .select('*', { count: 'exact', head: true });

            if (error) return { status: 'error', database: 'supabase', message: error.message };
            return { status: 'ok', database: 'supabase' };
        } catch (e: any) {
            return { status: 'error', database: 'supabase', message: e.message ?? 'Unknown error' };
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
        } catch (e: any) {
            return asErr(e.message ?? 'getPartnerPreferences failed');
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
                const explicitId = randomUUID();
                const ins = await this.supabaseClient
                    .from('partner_preferences')
                    .insert({ id: explicitId, ...preferencesData, created_at: new Date().toISOString() })
                    .select(PARTNER_PREFS_SELECT)
                    .maybeSingle();

                if (ins.error) return asErr(ins.error.message);
                return asOk(ins.data);
            }
        } catch (e: any) {
            return asErr(e.message ?? 'upsertPartnerPreferences failed');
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
        } catch (e: any) {
            return asErr(e.message ?? 'getMatchingCandidates failed');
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
        } catch (e: any) {
            return asErr(e.message ?? 'getProfileForMatching failed');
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
        } catch (e: any) {
            return asErr(e.message ?? 'getCandidatePreferences failed');
        }
    }

    async insertMatchHistory(match: {
        id: string;
        seekerId: string;
        candidateId: string;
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
                    compatibility_score: match.score,
                    reasons: match.reasons,
                    created_at: match.timestamp,
                })
                .select('id')
                .maybeSingle();

            if (error) return asErr(error.message);
            return asOk(data);
        } catch (e: any) {
            return asErr(e.message ?? 'insertMatchHistory failed');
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
        } catch (e: any) {
            return asErr(e.message ?? 'getMaxMatchRound failed');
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
        } catch (e: any) {
            return asErr(e.message ?? 'getUserCommunityPool failed');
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
        } catch (e: any) {
            return asErr(e.message ?? 'getCandidatePreferencesSingle failed');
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
        } catch (e: any) {
            return asErr(e.message ?? 'insertMatchRecord failed');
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
        } catch (e: any) {
            return asErr(e.message ?? 'insertMatchExplanation failed');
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
        } catch (e: any) {
            return asErr(e.message ?? 'updateMatchRound failed');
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
        } catch (e: any) {
            return asErr(e.message ?? 'getActiveSeekers failed');
        }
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