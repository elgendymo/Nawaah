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

  it('returns 401 without cookie', async () => {
    jest.doMock('next/headers', () => ({ cookies: jest.fn().mockResolvedValue({ get: () => undefined }) }));
    jest.doMock('next/server', () => ({ NextResponse: { json: (d: any, init?: any) => ({ ...d, status: init?.status || 200 }) } }));
    const { POST } = await import('../app/api/onboarding/contact/route');
    const req = { json: async () => ({ email: 'a@b.com' }) } as any;
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('returns 200 with cookie', async () => {
    const saveMock = jest.fn().mockResolvedValue({ data: {}, error: null });
    
    jest.doMock('next/headers', () => ({ 
      cookies: jest.fn().mockResolvedValue({ 
        get: jest.fn().mockReturnValue({ value: 'token' }) 
      }) 
    }));
    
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
    const req = { 
      json: async () => ({ email: 'a@b.com' }),
      headers: { get: () => null }
    } as any;
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(saveMock).toHaveBeenCalled();
  });
});
