import * as request from 'supertest'; import { setupTestDatabase, cleanupTestDatabase } from '../helpers/database';
import {describe} from "node:test";
import {app} from "../../src/server";

describe('Security Tests - Authentication', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('SQL Injection Protection', () => {
    test('should prevent SQL injection in login', async () => {
      const maliciousPayload = {
        email: "admin@test.com' OR '1'='1",
        accessCode: "TEST123' OR '1'='1"
      };

      const response = await request(app)
        .post('/api/auth/verify-code')
        .send(maliciousPayload);

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Invalid');
    });

    test('should sanitize special characters in user input', async () => {
      const maliciousPayload = {
        email: "<script>alert('xss')</script>@test.com",
        accessCode: "TEST123"
      };

      const response = await request(app)
        .post('/api/auth/verify-code')
        .send(maliciousPayload);

      expect(response.status).toBe(400);
    });
  });

  describe('XSS Protection', () => {
    test('should escape HTML in responses', async () => {
      const xssPayload = {
        email: "test@test.com",
        accessCode: "<script>alert('xss')</script>"
      };

      const response = await request(app)
        .post('/api/auth/verify-code')
        .send(xssPayload);

      expect(response.text).not.toContain('<script>');
      expect(response.text).not.toContain('alert(');
    });
  });

  describe('Rate Limiting', () => {
    test('should block excessive login attempts', async () => {
      const payload = {
        email: "test@test.com",
        accessCode: "INVALID"
      };

      // Make multiple requests to trigger rate limiting
      const requests = Array(10).fill(null).map(() =>
        request(app).post('/api/auth/verify-code').send(payload)
      );

      const responses = await Promise.all(requests);
      const rateLimitedResponses = responses.filter(r => r.status === 429);

      expect(rateLimitedResponses.length).toBeGreaterThan(0);
    });
  });

  describe('JWT Security', () => {
    test('should reject invalid JWT tokens', async () => {
      const response = await request(app)
        .get('/api/profile')
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(401);
    });

    test('should reject expired JWT tokens', async () => {
      // Create an expired token
      const expiredToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjE1MTYyMzkwMjJ9.invalid';

      const response = await request(app)
        .get('/api/profile')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(response.status).toBe(401);
    });
  });

  describe('Input Validation', () => {
    test('should validate email format', async () => {
      const invalidEmail = {
        email: "invalid-email",
        accessCode: "TEST123"
      };

      const response = await request(app)
        .post('/api/auth/verify-code')
        .send(invalidEmail);

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('email');
    });

    test('should limit input length', async () => {
      const longInput = {
        email: "a".repeat(1000) + "@test.com",
        accessCode: "TEST123"
      };

      const response = await request(app)
        .post('/api/auth/verify-code')
        .send(longInput);

      expect(response.status).toBe(400);
    });
  });

  describe('CORS Security', () => {
    test('should include proper CORS headers', async () => {
      const response = await request(app)
        .options('/api/auth/verify-code')
        .set('Origin', 'http://localhost:3000');

      expect(response.headers['access-control-allow-origin']).toBeDefined();
      expect(response.headers['access-control-allow-methods']).toBeDefined();
    });

    test('should reject unauthorized origins', async () => {
      const response = await request(app)
        .post('/api/auth/verify-code')
        .set('Origin', 'http://malicious-site.com')
        .send({ email: "test@test.com", accessCode: "TEST123" });

      // Should not include CORS headers for unauthorized origins
      expect(response.headers['access-control-allow-origin']).not.toBe('http://malicious-site.com');
    });
  });

  describe('Security Headers', () => {
    test('should include security headers', async () => {
      const response = await request(app).get('/api/auth/verify-code');

      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-frame-options']).toBeDefined();
      expect(response.headers['x-xss-protection']).toBeDefined();
      expect(response.headers['strict-transport-security']).toBeDefined();
    });
  });
});
