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

jest.mock('@/lib/server/auth', () => ({
  getAuthFromRequest: jest.fn().mockResolvedValue({ userId: '1', communityPoolId: '1', progress: { contact: false, phase1: false, phase2: false } }),
}));

jest.mock('@/lib/server/database/factory', () => ({
  DatabaseFactory: {
    createClient: jest.fn().mockReturnValue({
      saveContactForCurrentUser: jest.fn(async () => ({ data: { success: true }, error: null })),
      close: jest.fn().mockResolvedValue(undefined),
    }),
  },
}));

describe('contact upsert contract', () => {
  it('returns schema on valid payload', async () => {
    const { POST } = await import('@/app/api/onboarding/contact/route');
    const req = {
      method: 'POST',
      headers: new Headers({ 'content-type': 'application/json', 'x-access-code': 'abc' }),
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
      headers: new Headers({ 'content-type': 'application/json', 'x-access-code': 'abc' }),
      json: async () => ({}),
    } as any;
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});
