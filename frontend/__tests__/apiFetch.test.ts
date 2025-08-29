describe('apiFetch helpers', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.resetModules();
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  it('apiFetchServer composes absolute URL and sets headers', async () => {
    jest.doMock('next/headers', () => ({
      headers: () => ({
        get: (k: string) => (k === 'x-forwarded-host' ? 'host.test' : 'https'),
      }),
    }));
    const { apiFetchServer } = await import('@/lib/net/apiFetch.server');
    const mockFetch = jest.fn().mockResolvedValue({ ok: true }) as any;
    global.fetch = mockFetch;
    await apiFetchServer('/api/foo');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://host.test/api/foo',
      expect.objectContaining({
        cache: 'no-store',
        headers: expect.objectContaining({ 'x-internal': '1' }),
      })
    );
  });

  it('apiFetchClient uses env base and sets headers', async () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://origin.test';
    const { apiFetchClient } = await import('@/lib/net/apiFetch.client');
    const mockFetch = jest.fn().mockResolvedValue({ ok: true }) as any;
    global.fetch = mockFetch;
    await apiFetchClient('/api/bar');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://origin.test/api/bar',
      expect.objectContaining({
        cache: 'no-store',
        headers: expect.objectContaining({ 'x-internal': '1' }),
      })
    );
  });
});
