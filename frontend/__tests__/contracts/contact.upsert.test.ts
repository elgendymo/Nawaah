import { ContactUpsertResponseSchema } from '@/contracts/contact';
import fetch, { Request, Response as FetchResponse, Headers } from 'node-fetch';

class Response extends FetchResponse {
  static json(data: any, init?: any) {
    return new FetchResponse(JSON.stringify(data), {
      ...init,
      headers: { 'content-type': 'application/json', ...(init?.headers || {}) },
    });
  }
}

(global as any).fetch = fetch;
(global as any).Request = Request;
(global as any).Response = Response;
(global as any).Headers = Headers;

jest.mock('next/headers', () => ({
  cookies: jest.fn(async () => ({
    get: () => ({ value: 't' }),
  })),
}));

jest.mock('@/lib/server/database/production', () => ({
  ProductionDatabaseClient: jest.fn().mockImplementation(() => ({
    saveContactForCurrentUser: jest.fn(async () => ({})),
  })),
}));

describe('contact upsert contract', () => {
  it('returns schema on valid payload', async () => {
    const { POST } = await import('@/app/api/onboarding/contact/route');
    const req = {
      method: 'POST',
      headers: new Headers({ 'content-type': 'application/json', cookie: 'auth_token=t' }),
      json: async () => ({ email: 'a@b.com' }),
    } as any;
    const res = await POST(req);
    const json = await res.json();
    expect(ContactUpsertResponseSchema.safeParse(json).success).toBe(true);
  });

  it('fails on bad payload', async () => {
    const { POST } = await import('@/app/api/onboarding/contact/route');
    const req = {
      method: 'POST',
      headers: new Headers({ 'content-type': 'application/json', cookie: 'auth_token=t' }),
      json: async () => ({ email: 'not-an-email' }),
    } as any;
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});
