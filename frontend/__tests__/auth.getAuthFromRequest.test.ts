describe('getAuthFromRequest', () => {
  afterEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
  });

  it('extracts bearer token', async () => {
    let receivedCode: string | null = null;
    jest.doMock('@/lib/server/database/factory', () => ({
      DatabaseFactory: {
        createClient: jest.fn().mockReturnValue({
          getAccessCode: (code: string) => {
            receivedCode = code;
            return { data: { isUsed: false, ownerUserId: '1', communityPoolId: 1 }, error: null };
          },
          getUserById: jest.fn().mockResolvedValue({ data: { id: '1', communityPoolId: 1, email: null }, error: null }),
          getProfileByUserId: jest.fn().mockResolvedValue({ data: { firstName: null, lastName: null, isComplete: false }, error: null }),
        }),
      },
    }));
    const auth = await import('@/lib/server/auth');
    const req = { headers: new Headers({ authorization: 'Bearer abc123' }) } as any;
    await auth.getAuthFromRequest(req);
    expect(receivedCode).toBe('abc123');
  });

  it('extracts accesscode token', async () => {
    let receivedCode: string | null = null;
    jest.doMock('@/lib/server/database/factory', () => ({
      DatabaseFactory: {
        createClient: jest.fn().mockReturnValue({
          getAccessCode: (code: string) => {
            receivedCode = code;
            return { data: { isUsed: false, ownerUserId: '1', communityPoolId: 1 }, error: null };
          },
          getUserById: jest.fn().mockResolvedValue({ data: { id: '1', communityPoolId: 1, email: null }, error: null }),
          getProfileByUserId: jest.fn().mockResolvedValue({ data: { firstName: null, lastName: null, isComplete: false }, error: null }),
        }),
      },
    }));
    const auth = await import('@/lib/server/auth');
    const req = { headers: new Headers({ authorization: 'accesscode def456' }) } as any;
    await auth.getAuthFromRequest(req);
    expect(receivedCode).toBe('def456');
  });
});

