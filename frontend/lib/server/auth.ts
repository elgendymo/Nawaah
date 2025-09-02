import { z } from 'zod';
import { createHash } from 'crypto';
import { DatabaseFactory } from '@/lib/server/database/factory';

export const AuthProgressSchema = z.object({
  contact: z.boolean(),
  phase1: z.boolean(),
  phase2: z.boolean(),
});

export const AuthContextSchema = z.object({
  userId: z.string(),
  communityPoolId: z.string().nullable(),
  progress: AuthProgressSchema,
});

export type AuthContext = z.infer<typeof AuthContextSchema>;

function normalize(code: string): string {
  return code.trim().toLowerCase();
}

/**
 * Look up user information by access code. Returns null if code is invalid.
 */
export async function getUserByAccessCode(code: string): Promise<AuthContext | null> {
  const db = DatabaseFactory.createClient();
  const normalized = normalize(code);

  const codeRes = await db.getAccessCode(normalized);
  if (codeRes.error) throw new Error(codeRes.error.message);
  if (!codeRes.data) return null;
  const accessRow: any = codeRes.data;

  // If the access code has already been used but isn't bound to a user,
  // treat it as invalid to prevent downstream errors.
  if (accessRow.isUsed && !accessRow.ownerUserId) {
    return null;
  }

  let userId: string | null = accessRow.ownerUserId || null;
  if (!userId) {
    // Try to find user via users table if ownerUserId not present
    const usersRes = await db.getUsersByAccessCode(normalized);
    if (usersRes.error) {
      // Handle cases where the code is invalid or already used
      if (['invalid_code', 'code_already_used'].includes(usersRes.error.message)) {
        return null;
      }
      throw new Error(usersRes.error.message);
    }
    const firstUser = usersRes.data?.[0];
    if (firstUser) {
      userId = String(firstUser.id);
    }
    if (!userId) {
      // Create deterministic user for first-time access code
      const hash = createHash('sha256').update(normalized).digest('hex');
      userId = [
        hash.slice(0, 8),
        hash.slice(8, 12),
        hash.slice(12, 16),
        hash.slice(16, 20),
        hash.slice(20, 32),
      ].join('-');
      const email = `temp-${normalized}@nawaah.local`;
      const createRes = await db.createUserWithId(
        userId,
        email,
        accessRow.communityPoolId || 1
      );
      if (createRes.error && !createRes.error.message.includes('duplicate')) {
        throw new Error(createRes.error.message);
      }
      const claimRes = await db.claimAccessCode(normalized, userId);
      if (claimRes.error) {
        if (['code_already_used', 'invalid_code'].includes(claimRes.error.message)) {
          return null;
        }
        throw new Error(claimRes.error.message);
      }
    }
  }
  if (!userId) return null;

  const userRes = await db.getUserById(userId);
  if (userRes.error) throw new Error(userRes.error.message);
  if (!userRes.data) return null;
  const user = userRes.data as any;

  const profileRes = await db.getProfileByUserId(userId);
  if (profileRes.error) throw new Error(profileRes.error.message);
  const profile = profileRes.data as any;

  const progress = {
    contact: !!(user.email && !String(user.email).includes('@nawaah.local')),
    phase1: !!(profile && (profile.firstName || profile.lastName)),
    phase2: !!(profile && profile.isComplete),
  };

  return AuthContextSchema.parse({
    userId: String(user.id),
    communityPoolId: user.communityPoolId ? String(user.communityPoolId) : null,
    progress,
  });
}

/**
 * Extract access code from request headers and resolve auth context.
 */
export async function getAuthFromRequest(req: Request): Promise<AuthContext | null> {
  const headers = req.headers ?? new Headers();
  
  // First check for Authorization header (Bearer token or AccessCode)
  const authHeader = headers.get('authorization');
  if (authHeader) {
    const header = authHeader.trim();
    const bearerPrefix = 'bearer ';
    const accessPrefix = 'accesscode ';
    const lower = header.toLowerCase();
    
    if (lower.startsWith(bearerPrefix)) {
      const token = header.slice(bearerPrefix.length).trim();
      // Check if it's an auth token (starts with 'nawaah_token:' or similar pattern)
      if (token.includes('nawaah_token:') || token.length > 20) {
        // Handle as auth token
        const authContext = await resolveAuthFromToken(token);
        if (authContext) return authContext;
      }
      // If not an auth token, treat as access code
      return getUserByAccessCode(token);
    } else if (lower.startsWith(accessPrefix)) {
      const code = header.slice(accessPrefix.length).trim();
      return getUserByAccessCode(code);
    }
  }
  
  // Check for legacy x-access-code header
  const xAccessCode = headers.get('x-access-code');
  if (xAccessCode) {
    return getUserByAccessCode(xAccessCode.trim());
  }

  // Fallback to auth_token cookie for session-based auth
  const cookieHeader = headers.get('cookie') || '';
  const match = cookieHeader.match(/auth_token=([^;]+)/i);
  if (!match || !match[1]) return null;
  const token = decodeURIComponent(match[1]);
  
  return resolveAuthFromToken(token);
}

async function resolveAuthFromToken(token: string): Promise<AuthContext | null> {
  const db = DatabaseFactory.createClient();
  try {
    const userId = await db.userIdFromToken(token);
    if (!userId) return null;
    const userRes = await db.getUserById(userId);
    if (userRes.error || !userRes.data) return null;
    const user = userRes.data as any;
    const profileRes = await db.getProfileByUserId(userId);
    const profile = profileRes.data as any;
    const progress = {
      contact: !!(user.email && !String(user.email).includes('@nawaah.local')),
      phase1: !!(profile && (profile.firstName || profile.lastName)),
      phase2: !!(profile && profile.isComplete),
    };
    return AuthContextSchema.parse({
      userId: String(user.id),
      communityPoolId: user.communityPoolId ? String(user.communityPoolId) : null,
      progress,
    });
  } finally {
    await db.close();
  }
}

export async function resolveUserFromToken(token: string) {
  const db = DatabaseFactory.createClient();
  try {
    const userId = await db.userIdFromToken(token);
    if (!userId) return null;
    const res = await db.getUserById(userId);
    if (res.error || !res.data) return null;
    return res.data;
  } finally {
    await db.close();
  }
}
