describe('resolveAppOrigin', () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.VERCEL_URL;
    delete process.env.NODE_ENV;
    jest.resetModules();
  });

  it('with NEXT_PUBLIC_APP_URL returns it', async () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://example.com';
    const { resolveAppOrigin } = await import('@/config/origin');
    expect(resolveAppOrigin()).toBe('https://example.com');
  });

  it('with VERCEL_URL only', async () => {
    process.env.VERCEL_URL = 'my-app.vercel.app';
    const { resolveAppOrigin } = await import('@/config/origin');
    expect(resolveAppOrigin()).toBe('https://my-app.vercel.app');
  });

  it('with forwarded headers', async () => {
    const { resolveAppOrigin } = await import('@/config/origin');
    const h = new Headers({ 'x-forwarded-proto': 'http', 'x-forwarded-host': 'host.test' });
    expect(resolveAppOrigin(h)).toBe('http://host.test');
  });

  it('in dev without env', async () => {
    process.env.NODE_ENV = 'development';
    const { resolveAppOrigin } = await import('@/config/origin');
    expect(resolveAppOrigin()).toBe('http://localhost:3000');
  });

  it('in prod without env/headers throws', async () => {
    process.env.NODE_ENV = 'production';
    const { resolveAppOrigin } = await import('@/config/origin');
    expect(() => resolveAppOrigin()).toThrow();
  });
});
