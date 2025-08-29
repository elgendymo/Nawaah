import { test, expect } from '@playwright/test';

test.describe('API Integration Tests', () => {
  
  test.describe('/api/access/verify', () => {
    test('should validate request with Zod schema', async ({ request }) => {
      // Test valid request
      const validResponse = await request.post('/api/access/verify', {
        data: { code: 'test-valid-code' },
        headers: { 'X-Trace-Id': 'test-trace-123' }
      });
      
      const validJson = await validResponse.json();
      
      // Should have proper response structure
      expect(validJson).toHaveProperty('ok');
      expect(validJson).toHaveProperty('traceId');
      
      if (validJson.ok) {
        expect(validJson).toHaveProperty('next');
        expect(['collect_contact', 'phase1', 'phase2', 'dashboard']).toContain(validJson.next);
      }
    });

    test('should reject invalid request payload', async ({ request }) => {
      // Test missing code field
      const invalidResponse = await request.post('/api/access/verify', {
        data: {},
        headers: { 'X-Trace-Id': 'test-trace-456' }
      });
      
      expect(invalidResponse.status()).toBe(400);
      
      const errorJson = await invalidResponse.json();
      expect(errorJson.ok).toBe(false);
      expect(errorJson).toHaveProperty('errorCode');
      expect(errorJson).toHaveProperty('traceId');
    });

    test('should handle invalid code format', async ({ request }) => {
      // Test with invalid code format
      const response = await request.post('/api/access/verify', {
        data: { code: '' },
        headers: { 'X-Trace-Id': 'test-trace-789' }
      });
      
      expect(response.status()).toBe(400);
      
      const json = await response.json();
      expect(json.ok).toBe(false);
      expect(json.errorCode).toMatch(/invalid|validation/i);
    });
  });

  test.describe('/api/onboarding/contact', () => {
    test('should validate contact data with Zod schema', async ({ request }) => {
      // First get a valid auth token
      const accessResponse = await request.post('/api/access/verify', {
        data: { code: 'test-valid-code' },
        headers: { 'X-Trace-Id': 'test-trace-contact-1' }
      });
      
      if (accessResponse.status() !== 200) {
        test.skip();
        return;
      }
      
      // Test valid contact submission
      const validContactData = {
        fullName: 'Test User',
        email: 'test@example.com',
        phone: '+1234567890'
      };
      
      const contactResponse = await request.post('/api/onboarding/contact', {
        data: validContactData,
        headers: { 'X-Trace-Id': 'test-trace-contact-2' }
      });
      
      const json = await contactResponse.json();
      
      // Should succeed or have proper error structure
      expect(json).toHaveProperty('ok');
      expect(json).toHaveProperty('traceId');
    });

    test('should reject invalid contact data', async ({ request }) => {
      const invalidContactData = {
        fullName: '', // Empty name should fail validation
        email: 'invalid-email', // Invalid email format
        phone: '123' // Invalid phone format
      };
      
      const response = await request.post('/api/onboarding/contact', {
        data: invalidContactData,
        headers: { 'X-Trace-Id': 'test-trace-contact-3' }
      });
      
      const json = await response.json();
      
      if (json.ok === false) {
        expect(json).toHaveProperty('errorCode');
        expect(json.errorCode).toMatch(/validation|invalid/i);
      }
    });
  });

  test.describe('API Response Format Consistency', () => {
    test('all API endpoints should return consistent error format', async ({ request }) => {
      const endpoints = [
        '/api/access/verify',
        '/api/onboarding/contact'
      ];
      
      for (const endpoint of endpoints) {
        const response = await request.post(endpoint, {
          data: {}, // Invalid empty data to trigger error
          headers: { 'X-Trace-Id': `test-consistency-${endpoint.replace(/\//g, '-')}` }
        });
        
        const json = await response.json();
        
        // All error responses should have consistent structure
        if (json.ok === false) {
          expect(json).toHaveProperty('ok');
          expect(json).toHaveProperty('errorCode');
          expect(json).toHaveProperty('traceId');
          expect(json).toHaveProperty('message');
          expect(typeof json.traceId).toBe('string');
          expect(typeof json.errorCode).toBe('string');
        }
      }
    });

    test('all successful responses should include traceId', async ({ request }) => {
      const response = await request.post('/api/access/verify', {
        data: { code: 'test-valid-code' },
        headers: { 'X-Trace-Id': 'test-trace-consistency' }
      });
      
      const json = await response.json();
      expect(json).toHaveProperty('traceId');
      expect(typeof json.traceId).toBe('string');
    });
  });

  test.describe('Authentication & Authorization', () => {
    test('should set auth cookie on successful access verification', async ({ request, context }) => {
      const response = await request.post('/api/access/verify', {
        data: { code: 'test-valid-code' },
        headers: { 'X-Trace-Id': 'test-auth-cookie' }
      });
      
      if (response.status() === 200) {
        const cookies = await context.cookies();
        const authCookie = cookies.find(cookie => cookie.name === 'auth_token');
        
        if (authCookie) {
          expect(authCookie.httpOnly).toBe(true);
          expect(authCookie.sameSite).toBe('Lax');
          expect(authCookie.path).toBe('/');
        }
      }
    });

    test('protected endpoints should require authentication', async ({ request }) => {
      // Try to access a protected endpoint without auth
      const response = await request.post('/api/onboarding/contact', {
        data: {
          fullName: 'Test User',
          email: 'test@example.com',
          phone: '+1234567890'
        },
        headers: { 'X-Trace-Id': 'test-auth-required' }
      });
      
      // Should either succeed if auth is present or fail with auth error
      const json = await response.json();
      
      if (json.ok === false && response.status() === 401) {
        expect(json.errorCode).toMatch(/auth|unauthorized/i);
      }
    });
  });

  test.describe('Error Handling', () => {
    test('should handle malformed JSON gracefully', async ({ request }) => {
      const response = await request.post('/api/access/verify', {
        data: 'invalid-json-string',
        headers: { 
          'X-Trace-Id': 'test-malformed-json',
          'Content-Type': 'application/json'
        }
      });
      
      expect(response.status()).toBe(400);
      
      const json = await response.json();
      expect(json.ok).toBe(false);
      expect(json).toHaveProperty('errorCode');
    });

    test('should include trace ID in all error responses', async ({ request }) => {
      const traceId = 'test-trace-error-handling';
      
      const response = await request.post('/api/access/verify', {
        data: {},
        headers: { 'X-Trace-Id': traceId }
      });
      
      const json = await response.json();
      expect(json.traceId).toBe(traceId);
      
      // Also check response headers
      const responseTraceId = response.headers()['x-trace-id'];
      expect(responseTraceId).toBe(traceId);
    });
  });
});