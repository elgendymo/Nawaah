describe('apiFetch helpers', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.resetModules();
  });

  it('serverApiFetch composes absolute URL and sets headers', async () => {
    jest.doMock('@/config/origin', () => ({ resolveAppOrigin: () => 'https://origin.test' }));
    jest.doMock('next/headers', () => ({ headers: () => undefined }));
    const { serverApiFetch } = await import('@/lib/net/apiFetch');
    const mockFetch = jest.fn().mockResolvedValue({ ok: true }) as any;
    global.fetch = mockFetch;
    await serverApiFetch('/api/foo');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://origin.test/api/foo',
      expect.objectContaining({
        cache: 'no-store',
        headers: expect.objectContaining({ 'x-internal': '1' }),
      })
    );
  });

  it('clientApiFetch uses relative URL and sets headers', async () => {
    const { clientApiFetch } = await import('@/lib/net/apiFetch');
    const mockFetch = jest.fn().mockResolvedValue({ ok: true }) as any;
    global.fetch = mockFetch;
    await clientApiFetch('/api/bar');
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/bar',
      expect.objectContaining({
        cache: 'no-store',
        headers: expect.objectContaining({ 'x-internal': '1' }),
      })
    );
  });
});
