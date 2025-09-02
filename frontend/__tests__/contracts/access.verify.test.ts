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

jest.mock('@/lib/server/database', () => ({
  DatabaseFactory: { createClient: jest.fn() }
}));

import { DatabaseFactory } from '@/lib/server/database';

const mockDb = {
  verifyAccessCode: jest.fn(),
  close: jest.fn(),
};

(DatabaseFactory.createClient as jest.Mock).mockReturnValue(mockDb);

describe('access verify contract', () => {
  it('returns schema on valid payload', async () => {
    mockDb.verifyAccessCode.mockResolvedValue({
      data: {
        next: 'phase1',
        authToken: 't',
        progress: { contact: false, phase1: false, phase2: false },
        userId: 'u1',
        poolId: 'p1',
      },
      error: null,
    });
    const { POST } = await import('@/app/api/access/verify/route');
    const req = {
      method: 'POST',
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ code: 'abc' }),
    } as any;
    const res = await POST(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.next).toBe('phase1');
    expect(json.userId).toBe('u1');
    expect(json.progress).toEqual({ contact: false, phase1: false, phase2: false });
    expect(json.authToken).toBe('t');
    expect(json.poolId).toBe('p1');
    expect(json.traceId).toBeDefined();
    expect(res.headers.get('set-cookie')).toMatch(/auth_token=/);
  });

  it('returns error on bad payload', async () => {
    mockDb.verifyAccessCode.mockResolvedValue({ data: null, error: new Error('invalid_code') });
    const { POST } = await import('@/app/api/access/verify/route');
    const req = {
      method: 'POST',
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({}),
    } as any;
    const res = await POST(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.ok).toBe(false);
  });

  it('returns server error when database lookup fails', async () => {
    mockDb.verifyAccessCode.mockResolvedValue({ data: null, error: new Error('server_error') });
    const { POST } = await import('@/app/api/access/verify/route');
    const req = {
      method: 'POST',
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ code: 'abc' }),
    } as any;
    const res = await POST(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.ok).toBe(false);
    expect(json.errorCode).toBe('server_error');
  });
});
