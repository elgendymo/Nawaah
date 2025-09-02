describe('apiFetch helpers', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.resetModules();
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  it('apiFetchServer composes absolute URL and sets headers', async () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://origin.test';
    jest.doMock('next/headers', () => ({
      headers: () => new Headers(),
      cookies: () => ({ get: () => undefined }),
    }));
    const { apiFetchServer } = await import('@/lib/net/apiFetch');
    const mockFetch = jest.fn().mockResolvedValue({ ok: true }) as any;
    global.fetch = mockFetch;
    await apiFetchServer('/api/foo');
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('https://origin.test/api/foo');
    expect(init.cache).toBe('no-store');
    expect(init.headers.get('x-internal')).toBe('1');
  });

  it('apiFetchClient composes absolute URL and sets headers', async () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://app.test';
    const { apiFetchClient } = await import('@/lib/net/apiFetch');
    const mockFetch = jest.fn().mockResolvedValue({ ok: true }) as any;
    global.fetch = mockFetch;
    await apiFetchClient('/api/bar');
    const [url2, init2] = mockFetch.mock.calls[0];
    expect(url2).toBe('http://localhost/api/bar');
    expect(init2.cache).toBe('no-store');
    expect(init2.headers.get('x-internal')).toBe('1');
    expect(init2.credentials).toBe('include');
  });
});
