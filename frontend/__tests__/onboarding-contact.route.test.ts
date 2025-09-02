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
    const closeMock = jest.fn().mockResolvedValue(undefined);
    jest.doMock('@/lib/server/auth', () => ({ getAuthFromRequest: jest.fn().mockResolvedValue(null) }));
    jest.doMock('next/server', () => ({ NextResponse: { json: (d: any, init?: any) => ({ ...d, status: init?.status || 200 }) } }));
    jest.doMock('@/lib/server/database/factory', () => ({
      DatabaseFactory: {
        createClient: jest.fn().mockReturnValue({
          close: closeMock,
        }),
      },
    }));
    const { POST } = await import('../app/api/onboarding/contact/route');
    const req = { json: async () => ({ email: 'a@b.com' }), headers: new Headers() } as any;
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('returns 201 with valid auth and successful save', async () => {
    const saveMock = jest.fn().mockResolvedValue({ data: { success: true }, error: null });
    const closeMock = jest.fn().mockResolvedValue(undefined);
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
          close: closeMock,
        }),
      },
    }));
    const { POST } = await import('../app/api/onboarding/contact/route');
    const req = { json: async () => ({ email: 'test@example.com' }), headers: new Headers({ 'x-access-code': 'abc' }) } as any;
    const res = await POST(req);
    expect(res.status).toBe(201);
    expect(res.ok).toBe(true);
    expect(res.next).toBe('phase1');
    expect(saveMock).toHaveBeenCalled();
    expect(closeMock).toHaveBeenCalled();
  });

  it('returns 400 for invalid input', async () => {
    const closeMock = jest.fn().mockResolvedValue(undefined);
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
          close: closeMock,
        }),
      },
    }));
    const { POST } = await import('../app/api/onboarding/contact/route');
    const req = { json: async () => ({ email: 'invalid-email' }), headers: new Headers({ 'x-access-code': 'abc' }) } as any;
    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe('invalid_input');
  });

  it('returns 409 for duplicate email', async () => {
    const saveMock = jest.fn().mockResolvedValue({ data: null, error: { message: 'email already exists' } });
    const closeMock = jest.fn().mockResolvedValue(undefined);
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
          close: closeMock,
        }),
      },
    }));
    const { POST } = await import('../app/api/onboarding/contact/route');
    const req = { json: async () => ({ email: 'duplicate@example.com' }), headers: new Headers({ 'x-access-code': 'abc' }) } as any;
    const res = await POST(req);
    expect(res.status).toBe(409);
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe('email_already_exists');
  });

  it('returns 500 for database error', async () => {
    const saveMock = jest.fn().mockResolvedValue({ data: null, error: { message: 'database connection failed' } });
    const closeMock = jest.fn().mockResolvedValue(undefined);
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
          close: closeMock,
        }),
      },
    }));
    const { POST } = await import('../app/api/onboarding/contact/route');
    const req = { json: async () => ({ email: 'test@example.com' }), headers: new Headers({ 'x-access-code': 'abc' }) } as any;
    const res = await POST(req);
    expect(res.status).toBe(500);
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe('contact_save_failed');
  });
});
