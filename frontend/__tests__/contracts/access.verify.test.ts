import { VerifyAccessResponseSchema } from '@/contracts/access';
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
  getUserByAccessCode: jest.fn(),
}));

import { getUserByAccessCode } from '@/lib/server/auth';

describe('access verify contract', () => {
  it('returns schema on valid payload', async () => {
    (getUserByAccessCode as jest.Mock).mockResolvedValue({
      userId: '1',
      communityPoolId: '1',
      progress: { contact: false, phase1: false, phase2: false },
    });
    const { POST } = await import('@/app/api/access/verify/route');
    const req = {
      method: 'POST',
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ code: 'abc' }),
    } as any;
    const res = await POST(req);
    const json = await res.json();
    expect(VerifyAccessResponseSchema.safeParse(json).success).toBe(true);
  });

  it('fails on bad payload', async () => {
    (getUserByAccessCode as jest.Mock).mockResolvedValue({
      userId: '1',
      communityPoolId: '1',
      progress: { contact: false, phase1: false, phase2: false },
    });
    const { POST } = await import('@/app/api/access/verify/route');
    const req = {
      method: 'POST',
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({}),
    } as any;
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('returns 500 when database lookup fails', async () => {
    (getUserByAccessCode as jest.Mock).mockRejectedValue(new Error('db_failed'));
    const { POST } = await import('@/app/api/access/verify/route');
    const req = {
      method: 'POST',
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ code: 'abc' }),
    } as any;
    const res = await POST(req);
    expect(res.status).toBe(500);
  });
});
