import * as request from 'supertest';
import { app } from '../../src/server';
import { setupTestDatabase, cleanupTestDatabase } from '../helpers/database';
import {describe} from "node:test";

describe('Security Tests - API Endpoints', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('Parameter Pollution Protection', () => {
    test('should handle parameter pollution attacks', async () => {
      const response = await request(app)
        .get('/api/matches?limit=10&limit=1000&limit=99999');

      expect(response.status).not.toBe(500);
      // Should use the first or last parameter, not cause server error
    });
  });

  describe('NoSQL Injection Protection', () => {
    test('should prevent NoSQL injection in query parameters', async () => {
      const maliciousQuery = {
        age: { '$gt': '' },
        city: { '$ne': null }
      };

      const response = await request(app)
        .get('/api/matches')
        .query(maliciousQuery)
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(400);
    });
  });

  describe('File Upload Security', () => {
    test('should reject malicious file uploads', async () => {
      const maliciousFile = Buffer.from('<?php system($_GET["cmd"]); ?>');

      const response = await request(app)
        .post('/api/profile/upload')
        .attach('file', maliciousFile, 'malicious.php')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(400);
    });

    test('should limit file size', async () => {
      const largeFile = Buffer.alloc(10 * 1024 * 1024); // 10MB

      const response = await request(app)
        .post('/api/profile/upload')
        .attach('file', largeFile, 'large.jpg')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(413); // Payload too large
    });
  });

  describe('Path Traversal Protection', () => {
    test('should prevent directory traversal', async () => {
      const response = await request(app)
        .get('/api/files/../../../etc/passwd');

      expect(response.status).toBe(404);
    });
  });

  describe('CSRF Protection', () => {
    test('should require CSRF token for state-changing operations', async () => {
      const response = await request(app)
        .post('/api/matches/123/decision')
        .send({ decision: 'interested' })
        .set('Authorization', 'Bearer valid-token');

      // Should require CSRF token or use SameSite cookies
      expect(response.status).not.toBe(200);
    });
  });

  describe('Information Disclosure', () => {
    test('should not leak stack traces in production', async () => {
      const response = await request(app)
        .get('/api/nonexistent-endpoint');

      expect(response.body.stack).toBeUndefined();
      expect(response.text).not.toContain('Error:');
      expect(response.text).not.toContain('at ');
    });

    test('should not expose sensitive headers', async () => {
      const response = await request(app).get('/api/health');

      expect(response.headers['x-powered-by']).toBeUndefined();
      expect(response.headers['server']).toBeUndefined();
    });
  });

  describe('Session Security', () => {
    test('should use secure session configuration', async () => {
      const response = await request(app)
          .post('/api/auth/login')
          .send({ email: 'test@test.com', password: 'password' });

      // Normalize the Set-Cookie header to an array of strings
      const rawCookies = response.headers['set-cookie'];                // string | string[] | undefined
      const cookies: string[] = Array.isArray(rawCookies)
          ? rawCookies
          : rawCookies
              ? [rawCookies]
              : [];

      // Now we can safely use .some() on the array
      expect(cookies.some(cookie => cookie.includes('HttpOnly'))).toBe(true);
      expect(cookies.some(cookie => cookie.includes('Secure'))).toBe(true);
      expect(cookies.some(cookie => cookie.includes('SameSite'))).toBe(true);
    });
  });

    test('should invalidate sessions on logout', async () => {
      // First login
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({ email: 'test@test.com', password: 'password' });

      const token = loginResponse.body.token;

      // Use the token
      const protectedResponse = await request(app)
        .get('/api/profile')
        .set('Authorization', `Bearer ${token}`);

      expect(protectedResponse.status).not.toBe(401);

      // Logout
      await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${token}`);

      // Try to use the same token again
      const afterLogoutResponse = await request(app)
        .get('/api/profile')
        .set('Authorization', `Bearer ${token}`);

      expect(afterLogoutResponse.status).toBe(401);
    });

    test('should enforce session timeout', async () => {
      // Mock Date to simulate expired token
      const mockDate = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000); // 8 days in future
      jest.spyOn(global, 'Date').mockImplementation(() => mockDate as any);

      const expiredToken = 'expired-jwt-token-here';

      const response = await request(app)
        .get('/api/profile')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(response.status).toBe(401);
      expect(response.body.error).toContain('expired');

      // Restore Date
      (global.Date as any).mockRestore();
    });
  });

  describe('API Rate Limiting', () => {
    test('should enforce different rate limits for different endpoints', async () => {
      // Test auth endpoint rate limiting (stricter)
      const authRequests = Array(6).fill(null).map(() =>
        request(app)
          .post('/api/auth/verify-code')
          .send({ email: 'test@test.com', accessCode: 'INVALID' })
      );

      const authResponses = await Promise.all(authRequests);
      const rateLimitedAuth = authResponses.filter(r => r.status === 429);
      expect(rateLimitedAuth.length).toBeGreaterThan(0);

      // Test general API rate limiting (more lenient)
      const apiRequests = Array(10).fill(null).map(() =>
        request(app).get('/api/community/stats')
      );

      const apiResponses = await Promise.all(apiRequests);
      const rateLimitedApi = apiResponses.filter(r => r.status === 429);
      // General API should have higher threshold
      expect(rateLimitedApi.length).toBeLessThan(rateLimitedAuth.length);
    });
  });

  describe('Data Sanitization', () => {
    test('should sanitize HTML in user input', async () => {
      const maliciousData = {
        bio: '<script>alert("xss")</script><b>Bold text</b>',
        city: '<img src=x onerror=alert(1) alt="">London'
      };

      const response = await request(app)
        .post('/api/profile/phase1')
        .set('Authorization', 'Bearer valid-token')
        .send(maliciousData);

      // Should either reject the request or sanitize the input
      if (response.status === 200) {
        expect(response.body.data).not.toContain('<script>');
        expect(response.body.data).not.toContain('onerror');
      } else {
        expect(response.status).toBe(400);
      }
    });
});
