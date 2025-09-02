// Database type definitions
export interface SQLiteAccessCodeResult {
  id: number;
  code: string;
  is_used: number; // SQLite uses 0/1 for boolean
  created_at: string;
  used_at: string | null;
  community_pool_id: number;
  community_pool_name: string;
  location: string;
  description: string;
}

export interface SQLiteUserResult {
  id: number;
  email: string;
  community_pool_id: number;
  role?: string;
  is_active?: number;
}

export interface DatabaseResult<T> {
  data: T | null;
  error: { message: string } | null;
}

// Profile data types
export interface ProfileData {
  id?: string;
  userId: string;
  firstName?: string;
  lastName?: string;
  age?: number;
  gender?: string;
  city?: string;
  bio?: string;
  willingToRelocate?: string;
  prayerFrequency?: string;
  hijabView?: string;
  educationLevel?: string;
  smokingView?: string;
  hasChildren?: boolean;
  wantsChildren?: boolean;
  deenRank?: number;
  familyRank?: number;
  careerRank?: number;
  financialStabilityRank?: number;
  lifestyleRank?: number;
  isComplete?: boolean;
  completedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

// User data types
export interface UserData {
  id: string | number;
  email: string;
  communityPoolId?: number | string;
  role?: string;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

// Access code data types
export interface AccessCodeRow {
  id: string;
  code: string;
  useCount: number;
  reusable: boolean;
  ownerUserId: string | null;
  revoked: boolean;
  expiresAt: string | null;
  lastUsedAt: string | null;
  communityPoolId: string | null;
  isUsed: boolean;
}

// Database interface
export interface IDatabaseClient {
  // Access code operations
  getAccessCode(code: string): Promise<DatabaseResult<AccessCodeRow | null>>;
  verifyAccessCode(code: string): Promise<DatabaseResult<{ next: 'collect_contact' | 'phase1' | 'phase2' | 'dashboard'; authToken: string; progress: { contact: boolean; phase1: boolean; phase2: boolean }; userId: string; poolId?: string }>>;
  claimAccessCode(code: string, userId: string): Promise<DatabaseResult<AccessCodeRow>>;
  markAccessCodeAsUsed(code: string): Promise<DatabaseResult<any>>;

  // User operations
  createUser(email: string, communityPoolId: number | string): Promise<DatabaseResult<UserData>>;
  createUserWithId(id: string | number, email: string, communityPoolId: number | string): Promise<DatabaseResult<UserData>>;
  getUserByEmail(email: string): Promise<DatabaseResult<UserData | null>>;
  getUserById(id: string | number): Promise<DatabaseResult<UserData | null>>;
  getUsersByCommunityPool(poolId: number | string): Promise<DatabaseResult<UserData[]>>;
  getUsersByAccessCode(accessCode: string): Promise<DatabaseResult<UserData[]>>;
  upsertUserOnAuth(userId: string, email: string, communityPoolId?: string): Promise<DatabaseResult<UserData>>;
  ensureProfileExists(userId: string): Promise<DatabaseResult<ProfileData>>;
  setUserActiveStatus?(userId: string, isActive: boolean): Promise<DatabaseResult<{ isActive: boolean }>>;

  // Profile operations
  getProfileByUserId(userId: string | number): Promise<DatabaseResult<ProfileData>>;
  getProfileStatus(userId: string | number): Promise<DatabaseResult<any>>;
  upsertProfilePhase1(userId: string | number, payload: any): Promise<DatabaseResult<ProfileData>>;
  upsertProfilePhase2(userId: string | number, payload: any): Promise<DatabaseResult<ProfileData>>;

  // Community pool operations
  getCommunityPoolById(poolId: number | string): Promise<DatabaseResult<any>>;

  // Partner preferences operations
  getPartnerPreferences(userId: string | number): Promise<DatabaseResult<any>>;
  upsertPartnerPreferences(userId: string | number, payload: any): Promise<DatabaseResult<any>>;

  // Matching operations
  getMatchingCandidates(filters: { communityPoolId: string; seekerId: string; gender: string }): Promise<DatabaseResult<any[]>>;
  getProfileForMatching(userId: string): Promise<DatabaseResult<any>>;
  getCandidatePreferences(userIds: string[]): Promise<DatabaseResult<any[]>>;
  getCandidatePreferencesSingle(userId: string): Promise<DatabaseResult<any>>;
  insertMatchHistory(match: { id: string; seekerId: string; candidateId: string; matchRound: number; score: number; reasons: string; timestamp: string }): Promise<DatabaseResult<any>>;
  getMaxMatchRound(seekerId: string): Promise<DatabaseResult<number>>;
  getUserCommunityPool(userId: string): Promise<DatabaseResult<string>>;
  insertMatchRecord(match: any): Promise<DatabaseResult<any>>;
  insertMatchExplanation(explanation: any): Promise<DatabaseResult<any>>;
  updateMatchRound(seekerId: string, round: number): Promise<DatabaseResult<any>>;
  getActiveSeekers(): Promise<DatabaseResult<any[]>>;
  getMatchesForSeeker(userId: string): Promise<DatabaseResult<any[]>>;
  getMatchRoundInfo?(userId: string): Promise<DatabaseResult<{ matchRound: number; lastRunAt: string | null }>>;
  getInactiveSeekers?(daysSinceLastMatch: number): Promise<DatabaseResult<any[]>>;
  getAllCommunityPools?(): Promise<DatabaseResult<any[]>>;
  getCurrentMatches?(seekerId: string, matchRound: number): Promise<DatabaseResult<any[]>>;
  updateMatchScore?(seekerId: string, candidateId: string, newScore: number): Promise<DatabaseResult<any>>;

  // Contact operations
  saveContactForCurrentUser(params: { token: string; email: string; phone?: string }): Promise<DatabaseResult<any>>;

  // Token operations
  userIdFromToken(token: string): Promise<string>;
  isUserActive(token: string): Promise<boolean>;

  // Utility operations
  healthCheck(): Promise<{ status: 'ok' | 'error', database: 'sqlite' | 'supabase', message?: string }>;
  close(): Promise<void>;
}
