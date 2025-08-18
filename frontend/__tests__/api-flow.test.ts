import type { NextApiRequest, NextApiResponse } from 'next';

/* End-to-end-ish flow test of Next API handlers with mocked DB.
   Flow: verify access code -> register (issue JWT cookie) -> save phase1 -> save phase2 -> status
*/

// Mock DB module before importing handlers
const mockDatabase = {
  getAccessCode: jest.fn(),
  claimAccessCode: jest.fn(),
  getUserByEmail: jest.fn(),
  createUser: jest.fn(),
  getUserById: jest.fn(),
  getProfileByUserId: jest.fn(),
  upsertProfilePhase1: jest.fn(),
  upsertProfilePhase2: jest.fn(),
  getUsersByAccessCode: jest.fn(),
  getUsersByCommunityPool: jest.fn(),
};

jest.mock('@/lib/server/database', () => ({
  db: mockDatabase,
  DatabaseFactory: {
    createClient: jest.fn(() => mockDatabase)
  },
  isDatabaseConfigured: jest.fn(() => true),
  isSupabaseConfigured: jest.fn(() => false)
}));

// Silence secureLog during tests
jest.mock('@/lib/server/sanitizeLog', () => ({
  secureLog: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

// Helpers to create minimal req/res
function createReqRes(opts: Partial<NextApiRequest & { body?: any; cookies?: any; headers?: any; }>): { req: any; res: any } {
  const headers: Record<string, string> = (opts.headers as any) || {};
  const resHeaders: Record<string, string | string[]> = {};
  const res: Partial<NextApiResponse & { _body?: any; _status?: number; }> = {
    statusCode: 200,
    setHeader: function (key: string, val: any) {
      resHeaders[key.toLowerCase()] = val;
      return this as any;
    },
    getHeader: (key: string) => resHeaders[key.toLowerCase()],
    status: function (code: number) { this.statusCode = code; return this as any; },
    json: function (data: any) { (this as any)._body = data; return this as any; },
  };
  const req: Partial<NextApiRequest> = {
    method: opts.method || 'GET',
    body: opts.body,
    cookies: opts.cookies || {},
    headers,
    socket: { remoteAddress: '127.0.0.1' } as any,
  };
  return { req, res } as any;
}

// Import handlers after mocks
const verifyHandler = require('@/pages/api/auth/verify-code').default as (req: NextApiRequest, res: NextApiResponse) => Promise<void>;
const registerHandler = require('@/pages/api/auth/register').default as (req: NextApiRequest, res: NextApiResponse) => Promise<void>;
const phase1Handler = require('@/pages/api/profile/phase1').default as (req: NextApiRequest, res: NextApiResponse) => Promise<void>;
const phase2Handler = require('@/pages/api/profile/phase2').default as (req: NextApiRequest, res: NextApiResponse) => Promise<void>;
const statusHandler = require('@/pages/api/profile/status').default as (req: NextApiRequest, res: NextApiResponse) => Promise<void>;

// Get the mocked db for testing
const { db } = require('@/lib/server/database');

// Ensure deterministic env
beforeAll(() => {
  // Avoid assigning to read-only NODE_ENV; not needed for this test
  (process as any).env.JWT_SECRET = 'testsecret';
  (process as any).env.FORCE_SQLITE = 'true';
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Full registration and profile flow', () => {
  it('verifies code, registers, saves profile phase1 & phase2, then returns complete status', async () => {
    const accessCode = 'DEMO001';
    const email = 'user@example.com';

    // Step 1: Verify access code
    db.getAccessCode.mockResolvedValueOnce({
      data: {
        id: 1,
        code: accessCode,
        isUsed: false,
        community_pools: { id: 1, name: 'Main Pool', location: 'Global', description: 'desc' },
      },
      error: null,
    });

    const v = createReqRes({ method: 'POST', body: { accessCode } });
    await verifyHandler(v.req, v.res);
    expect(v.res.statusCode).toBe(200);
    expect((v.res as any)._body).toMatchObject({ valid: true });

    // Step 2: Register (SQLite path forced)
    db.claimAccessCode.mockResolvedValueOnce({
      data: {
        id: 1,
        code: accessCode,
        community_pools: { id: 1, name: 'Main Pool' },
      },
      error: null,
    });
    db.getUserByEmail.mockResolvedValueOnce({ data: null, error: null });
    db.createUser.mockResolvedValueOnce({ data: { id: 123, email, community_pool_id: 1 }, error: null });

    const r = createReqRes({ method: 'POST', body: { accessCode, email } });
    await registerHandler(r.req, r.res);
    expect(r.res.statusCode).toBe(201);

    const setCookie = r.res.getHeader('set-cookie') as string[] | string | undefined;
    expect(setCookie).toBeTruthy();
    const cookies = Array.isArray(setCookie) ? setCookie.join(';') : String(setCookie);
    const tokenMatch = cookies.match(/auth_token=([^;]+)/);
    expect(tokenMatch).toBeTruthy();
    const authToken = tokenMatch ? tokenMatch[1] : '';
    expect(authToken.length).toBeGreaterThan(10);

    // Step 3: Phase 1 save
    const phase1Payload = { firstName: 'Ali', lastName: 'Z', age: 28, gender: 'MALE', city: 'Cairo' };
    // auth lookup for phase1
    db.getUserById.mockResolvedValueOnce({ data: { id: 123, email }, error: null });
    db.upsertProfilePhase1.mockResolvedValueOnce({
      data: {
        id: 'p1', userId: '123', firstName: 'Ali', lastName: 'Z', age: 28, gender: 'MALE',
        isComplete: false,
      },
      error: null,
    });

    const p1 = createReqRes({ method: 'POST', body: phase1Payload, cookies: { auth_token: authToken } });
    await phase1Handler(p1.req, p1.res);
    expect(p1.res.statusCode).toBe(200);
    expect((p1.res as any)._body).toHaveProperty('profile');

    // Step 4: Phase 2 save
    const phase2Payload = { deenRank: 5, familyRank: 4, careerRank: 3, financialStabilityRank: 2, lifestyleRank: 1 };
    // auth lookup for phase2
    db.getUserById.mockResolvedValueOnce({ data: { id: 123, email }, error: null });
    db.upsertProfilePhase2.mockResolvedValueOnce({
      data: {
        id: 'p1', userId: '123', firstName: 'Ali', lastName: 'Z', age: 28, gender: 'MALE',
        isComplete: true, completedAt: new Date().toISOString(),
      },
      error: null,
    });

    const p2 = createReqRes({ method: 'POST', body: phase2Payload, cookies: { auth_token: authToken } });
    await phase2Handler(p2.req, p2.res);
    expect(p2.res.statusCode).toBe(200);
    expect((p2.res as any)._body.profile.isComplete).toBe(true);

    // Step 5: Status shows complete
    // auth lookup for status
    db.getUserById.mockResolvedValueOnce({ data: { id: 123, email }, error: null });
    db.getProfileByUserId.mockResolvedValueOnce({
      data: {
        id: 'p1', userId: '123', firstName: 'Ali', lastName: 'Z', age: 28, gender: 'MALE',
        isComplete: true, completedAt: new Date().toISOString(),
      },
      error: null,
    });

    const s = createReqRes({ method: 'GET', cookies: { auth_token: authToken } });
    await statusHandler(s.req, s.res);
    expect(s.res.statusCode).toBe(200);
    const status = (s.res as any)._body;
    expect(status).toMatchObject({ hasProfile: true, isComplete: true });
  });
});
