describe('apiFetch helpers', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.resetModules();
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  it('apiFetchServer composes absolute URL and sets headers', async () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://origin.test';
    jest.doMock('next/headers', () => ({ headers: () => new Headers() }));
    const { apiFetchServer } = await import('@/lib/net/apiFetch');
    const mockFetch = jest.fn().mockResolvedValue({ ok: true }) as any;
    global.fetch = mockFetch;
    await apiFetchServer('/api/foo');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://origin.test/api/foo',
      expect.objectContaining({
        cache: 'no-store',
        headers: expect.objectContaining({ 'x-internal': '1' }),
      })
    );
  });

  it('apiFetchClient composes absolute URL and sets headers', async () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://app.test';
    const { apiFetchClient } = await import('@/lib/net/apiFetch');
    const mockFetch = jest.fn().mockResolvedValue({ ok: true }) as any;
    global.fetch = mockFetch;
    await apiFetchClient('/api/bar');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://app.test/api/bar',
      expect.objectContaining({
        cache: 'no-store',
        headers: expect.objectContaining({ 'x-internal': '1' }),
      })
    );
  });
});
