// minimal fetch API globals for Next server modules
(global as any).Request = class {};

describe('onboarding contact API', () => {
  afterEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
  });

  it('returns 401 without cookie', async () => {
    jest.doMock('next/headers', () => ({ cookies: jest.fn().mockResolvedValue({ get: () => undefined }) }));
    jest.doMock('next/server', () => ({ NextResponse: { json: (d: any, init?: any) => ({ ...d, status: init?.status || 200 }) } }));
    const { POST } = await import('@/app/api/onboarding/contact/route');
    const req = { json: async () => ({ email: 'a@b.com' }) } as any;
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('returns 200 with cookie', async () => {
    const saveMock = jest.fn();
    jest.doMock('next/headers', () => ({ cookies: jest.fn().mockResolvedValue({ get: () => ({ value: 'token' }) }) }));
    jest.doMock('next/server', () => ({ NextResponse: { json: (d: any, init?: any) => ({ ...d, status: init?.status || 200 }) } }));
    jest.doMock('@/lib/server/database/production', () => ({
      ProductionDatabaseClient: jest.fn().mockImplementation(() => ({
        saveContactForCurrentUser: saveMock,
      })),
    }));
    const { POST } = await import('@/app/api/onboarding/contact/route');
    const req = { json: async () => ({ email: 'a@b.com' }) } as any;
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(saveMock).toHaveBeenCalled();
  });
});
