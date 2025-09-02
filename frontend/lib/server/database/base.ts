import { DatabaseResult, ProfileData, IDatabaseClient } from './types';

export abstract class BaseDatabaseClient implements IDatabaseClient {
  // Helper method to convert SQLite results to Supabase-like format
  protected formatSQLiteResult<T>(data: T | null, error?: Error): DatabaseResult<T> {
    if (error) {
      return { data: null, error: { message: error.message } };
    }
    return { data, error: null };
  }

  // Helper method specifically for array results to fix type errors
  protected formatSQLiteArrayResult<T>(data: T[] | null, error?: Error): DatabaseResult<T[]> {
    if (error) {
      return { data: [], error: { message: error.message } };
    }
    return { data: data || [], error: null };
  }

  // Map DB row to API Profile shape (partial support if columns missing)
  protected mapProfileRow(row: any): ProfileData | null {
    if (!row) return null;
    const get = (a: any, b: any) => (a !== undefined ? a : b);
    return {
      id: String(get(row.id, row.id)),
      userId: String(get(row.user_id, row.userId)),
      firstName: get(row.first_name, row.firstName) ?? '',
      lastName: get(row.last_name, row.lastName) ?? '',
      age: get(row.age, row.age) ?? null,
      gender: get(row.gender, row.gender) ?? null,
      city: get(row.city, row.city) ?? '',
      bio: get(row.bio, row.bio) ?? '',
      willingToRelocate: get(row.willing_to_relocate, row.willingToRelocate) ?? null,
      prayerFrequency: get(row.prayer_frequency, row.prayerFrequency) ?? null,
      hijabView: get(row.hijab_view, row.hijabView) ?? null,
      educationLevel: get(row.education_level, row.educationLevel) ?? null,
      smokingView: get(row.smoking_view, row.smokingView) ?? null,
      hasChildren: get(row.has_children, row.hasChildren) ?? null,
      wantsChildren: get(row.wants_children, row.wantsChildren) ?? null,
      deenRank: get(row.deen_rank, row.deenRank) ?? null,
      familyRank: get(row.family_rank, row.familyRank) ?? null,
      careerRank: get(row.career_rank, row.careerRank) ?? null,
      financialStabilityRank: get(row.financial_stability_rank, row.financialStabilityRank) ?? null,
      lifestyleRank: get(row.lifestyle_rank, row.lifestyleRank) ?? null,
      isComplete: Boolean(get(row.is_complete, row.isComplete) ?? false),
      completedAt: get(row.completed_at, row.completedAt) ?? null,
      createdAt: get(row.created_at, row.createdAt) ?? null,
      updatedAt: get(row.updated_at, row.updatedAt) ?? null,
    };
  }

  // Abstract methods that must be implemented by subclasses
  abstract getAccessCode(code: string): Promise<DatabaseResult<import('./types').AccessCodeRow | null>>;
  abstract verifyAccessCode(code: string): Promise<DatabaseResult<{ next: 'collect_contact' | 'phase1' | 'phase2' | 'dashboard'; authToken: string; progress: { contact: boolean; phase1: boolean; phase2: boolean }; userId: string; poolId?: string }>>;
  abstract claimAccessCode(code: string, userId: string): Promise<DatabaseResult<import('./types').AccessCodeRow>>;
  abstract markAccessCodeAsUsed(code: string): Promise<DatabaseResult<any>>;
  abstract createUser(email: string, communityPoolId: number | string): Promise<DatabaseResult<any>>;
  abstract createUserWithId(id: string | number, email: string, communityPoolId: number | string): Promise<DatabaseResult<any>>;
  abstract getUserByEmail(email: string): Promise<DatabaseResult<any>>;
  abstract getUserById(id: string | number): Promise<DatabaseResult<any>>;
  abstract getUsersByCommunityPool(poolId: number | string): Promise<DatabaseResult<any[]>>;
  abstract getUsersByAccessCode(accessCode: string): Promise<DatabaseResult<any[]>>;
  abstract upsertUserOnAuth(userId: string, email: string, communityPoolId?: string): Promise<DatabaseResult<any>>;
  abstract ensureProfileExists(userId: string): Promise<DatabaseResult<any>>;
  abstract setUserActiveStatus?(userId: string, isActive: boolean): Promise<DatabaseResult<any>>;
  abstract getProfileByUserId(userId: string | number): Promise<DatabaseResult<any>>;
  abstract getProfileStatus(userId: string | number): Promise<DatabaseResult<any>>;
  abstract upsertProfilePhase1(userId: string | number, payload: any): Promise<DatabaseResult<any>>;
  abstract upsertProfilePhase2(userId: string | number, payload: any): Promise<DatabaseResult<any>>;
  abstract getCommunityPoolById(poolId: number | string): Promise<DatabaseResult<any>>;
  abstract getPartnerPreferences(userId: string | number): Promise<DatabaseResult<any>>;
  abstract upsertPartnerPreferences(userId: string | number, payload: any): Promise<DatabaseResult<any>>;
  abstract getMatchingCandidates(filters: { communityPoolId: string; seekerId: string; gender: string }): Promise<DatabaseResult<any[]>>;
  abstract getProfileForMatching(userId: string): Promise<DatabaseResult<any>>;
  abstract getCandidatePreferences(userIds: string[]): Promise<DatabaseResult<any[]>>;
  abstract getCandidatePreferencesSingle(userId: string): Promise<DatabaseResult<any>>;
  abstract insertMatchHistory(match: { id: string; seekerId: string; candidateId: string; matchRound: number; score: number; reasons: string; timestamp: string }): Promise<DatabaseResult<any>>;
  abstract getMaxMatchRound(seekerId: string): Promise<DatabaseResult<number>>;
  abstract getUserCommunityPool(userId: string): Promise<DatabaseResult<string>>;
  abstract insertMatchRecord(match: any): Promise<DatabaseResult<any>>;
  abstract insertMatchExplanation(explanation: any): Promise<DatabaseResult<any>>;
  abstract updateMatchRound(seekerId: string, round: number): Promise<DatabaseResult<any>>;
  abstract getActiveSeekers(): Promise<DatabaseResult<any[]>>;
  abstract getMatchesForSeeker(userId: string): Promise<DatabaseResult<any[]>>;
  abstract getMatchRoundInfo?(userId: string): Promise<DatabaseResult<{ matchRound: number; lastRunAt: string | null }>>;
  abstract saveContactForCurrentUser(params: { token: string; email: string; phone?: string }): Promise<DatabaseResult<any>>;
  abstract userIdFromToken(token: string): Promise<string>;
  abstract isUserActive(token: string): Promise<boolean>;
  abstract healthCheck(): Promise<{ status: 'ok' | 'error', database: 'sqlite' | 'supabase', message?: string }>;
  abstract close(): Promise<void>;
}
