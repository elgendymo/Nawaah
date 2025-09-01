// minimal fetch API globals for Next server modules
(global as any).Request = class {};

// Mock Supabase to avoid ES module issues
jest.mock('../lib/server/database/production', () => ({
  supabaseServerClient: jest.fn()
}));

describe('onboarding contact API', () => {
  afterEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
  });

  it('returns 401 without header', async () => {
    jest.doMock('@/lib/server/auth', () => ({ getAuthFromRequest: jest.fn().mockResolvedValue(null) }));
    jest.doMock('next/server', () => ({ NextResponse: { json: (d: any, init?: any) => ({ ...d, status: init?.status || 200 }) } }));
    const { POST } = await import('../app/api/onboarding/contact/route');
    const req = { json: async () => ({ email: 'a@b.com' }), headers: new Headers() } as any;
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('returns 200 with header', async () => {
    const saveMock = jest.fn().mockResolvedValue({ data: {}, error: null });
    jest.doMock('@/lib/server/auth', () => ({ getAuthFromRequest: jest.fn().mockResolvedValue({ userId: '1', communityPoolId: '1', progress: { contact: false, phase1: false, phase2: false } }) }));
    jest.doMock('next/server', () => ({
      NextResponse: {
        json: (data: any, init?: any) => ({
          ...data,
          status: init?.status || 200
        })
      }
    }));
    jest.doMock('@/lib/server/database/factory', () => ({
      DatabaseFactory: {
        createClient: jest.fn().mockReturnValue({
          saveContactForCurrentUser: saveMock,
        }),
      },
    }));
    const { POST } = await import('../app/api/onboarding/contact/route');
    const req = { json: async () => ({ email: 'a@b.com' }), headers: new Headers({ 'x-access-code': 'abc' }) } as any;
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(saveMock).toHaveBeenCalled();
  });
});
