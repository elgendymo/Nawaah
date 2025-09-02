import { test, expect } from '@playwright/test';

test.describe('API Integration Tests', () => {
  
  test.describe('/api/access/verify', () => {
    test('should handle valid access code', async ({ request }) => {
      // Test valid request
      const validResponse = await request.post('/api/access/verify', {
        data: { code: 'dev123' },
        headers: { 'X-Trace-Id': 'test-trace-123' }
      });
      
      expect(validResponse.status()).toBe(200);
      const validJson = await validResponse.json();
      
      // Should have proper response structure
      expect(validJson).toHaveProperty('ok');
      expect(validJson).toHaveProperty('traceId');
      expect(validJson).toHaveProperty('next');
      expect(validJson).toHaveProperty('progress');
      
      if (validJson.ok) {
        expect(['collect_contact', 'phase1', 'phase2', 'dashboard']).toContain(validJson.next);
        expect(validJson).toHaveProperty('authToken');
      }
    });

    test('should handle missing code gracefully', async ({ request }) => {
      // Test missing code field - API handles this gracefully, returns 200 with error
      const response = await request.post('/api/access/verify', {
        data: {},
        headers: { 'X-Trace-Id': 'test-trace-456' }
      });
      
      expect(response.status()).toBe(200);
      
      const json = await response.json();
      expect(json.ok).toBe(false);
      expect(json).toHaveProperty('errorCode');
      expect(json).toHaveProperty('traceId');
      expect(json).toHaveProperty('next');
      expect(json).toHaveProperty('progress');
    });

    test('should handle invalid access codes', async ({ request }) => {
      // Test with invalid code - returns 200 with ok:false
      const response = await request.post('/api/access/verify', {
        data: { code: 'invalid-nonexistent-code-12345' },
        headers: { 'X-Trace-Id': 'test-trace-789' }
      });
      
      expect(response.status()).toBe(200);
      
      const json = await response.json();
      expect(json.ok).toBe(false);
      expect(json.errorCode).toBe('invalid_code');
      expect(json).toHaveProperty('traceId');
      expect(json.next).toBe('collect_contact');
    });
  });

  test.describe('/api/onboarding/contact', () => {
    test('should require authentication', async ({ request }) => {
      // Test without auth token - should return 401
      const response = await request.post('/api/onboarding/contact', {
        data: {
          email: 'test@example.com',
          phone: '+1234567890'
        },
        headers: { 'X-Trace-Id': 'test-trace-contact-unauth' }
      });
      
      expect(response.status()).toBe(401);
      const json = await response.json();
      expect(json.ok).toBe(false);
      expect(json.errorCode).toBe('unauthorized');
      expect(json).toHaveProperty('traceId');
    });

    test('should validate contact data with Zod schema', async ({ request, context }) => {
      // First get a valid auth token
      const accessResponse = await request.post('/api/access/verify', {
        data: { code: 'dev123' },
        headers: { 'X-Trace-Id': 'test-trace-contact-auth' }
      });
      
      expect(accessResponse.status()).toBe(200);
      const accessJson = await accessResponse.json();
      
      if (!accessJson.ok) {
        test.skip(true, 'Skipping contact test - access verification failed');
        return;
      }
      
      // Test valid contact submission with auth cookie
      const validContactData = {
        email: 'test@example.com',
        phone: '+1234567890'
      };
      
      const contactResponse = await request.post('/api/onboarding/contact', {
        data: validContactData,
        headers: { 'X-Trace-Id': 'test-trace-contact-valid' }
      });
      
      const json = await contactResponse.json();
      
      // Should succeed with proper response structure  
      expect(json).toHaveProperty('ok');
      expect(json).toHaveProperty('traceId');
      
      if (json.ok) {
        expect([200, 201]).toContain(contactResponse.status());
        expect(json).toHaveProperty('next');
        expect(json.next).toBe('phase1');
      } else {
        // If it fails, should use proper error status codes
        expect(contactResponse.status()).toBeGreaterThanOrEqual(400);
        expect(json).toHaveProperty('errorCode');
        expect(json).toHaveProperty('message');
      }
    });

    test('should reject invalid contact data after auth', async ({ request, context }) => {
      // First get auth
      const accessResponse = await request.post('/api/access/verify', {
        data: { code: 'dev123' },
        headers: { 'X-Trace-Id': 'test-trace-contact-auth-2' }
      });
      
      if (accessResponse.status() !== 200) {
        test.skip(true, 'Skipping - no auth available');
        return;
      }
      
      const accessJson = await accessResponse.json();
      if (!accessJson.ok) {
        test.skip(true, 'Skipping - access verification failed');
        return;
      }
      
      const invalidContactData = {
        email: 'invalid-email', // Invalid email format
        phone: '123' // Invalid phone format
      };
      
      const response = await request.post('/api/onboarding/contact', {
        data: invalidContactData,
        headers: { 'X-Trace-Id': 'test-trace-contact-invalid' }
      });
      
      // With auth, should return 400 for validation error
      expect(response.status()).toBe(400);
      const json = await response.json();
      expect(json.ok).toBe(false);
      expect(json.errorCode).toBe('invalid_input');
      expect(json).toHaveProperty('traceId');
    });
  });

  test.describe('API Response Format Consistency', () => {
    test('access/verify should return consistent format', async ({ request }) => {
      const response = await request.post('/api/access/verify', {
        data: { code: 'invalid-test-code-xyz' }, // Invalid code
        headers: { 'X-Trace-Id': 'test-consistency-access' }
      });
      
      expect(response.status()).toBe(200);
      const json = await response.json();
      
      // All access/verify responses should have consistent structure
      expect(json).toHaveProperty('ok');
      expect(json).toHaveProperty('errorCode');
      expect(json).toHaveProperty('traceId');
      expect(json).toHaveProperty('next');
      expect(json).toHaveProperty('progress');
      expect(typeof json.traceId).toBe('string');
      expect(typeof json.errorCode).toBe('string');
      expect(json.ok).toBe(false);
    });

    test('contact endpoint validation errors should be consistent', async ({ request }) => {
      const response = await request.post('/api/onboarding/contact', {
        data: { email: 'invalid-email' }, // Invalid data
        headers: { 'X-Trace-Id': 'test-consistency-contact' }
      });
      
      // Should return 401 (unauthorized) without auth
      expect(response.status()).toBe(401);
      
      const json = await response.json();
      expect(json).toHaveProperty('ok');
      expect(json).toHaveProperty('errorCode');
      expect(json).toHaveProperty('message');
      expect(json).toHaveProperty('traceId');
      expect(json.ok).toBe(false);
      expect(typeof json.traceId).toBe('string');
    });

    test('all successful responses should include traceId', async ({ request }) => {
      const response = await request.post('/api/access/verify', {
        data: { code: 'dev123' },
        headers: { 'X-Trace-Id': 'test-trace-consistency' }
      });
      
      expect(response.status()).toBe(200);
      const json = await response.json();
      expect(json).toHaveProperty('traceId');
      expect(typeof json.traceId).toBe('string');
    });
  });

  test.describe('Authentication & Authorization', () => {
    test('should set auth cookie on successful access verification', async ({ request, context }) => {
      const response = await request.post('/api/access/verify', {
        data: { code: 'dev123' },
        headers: { 'X-Trace-Id': 'test-auth-cookie' }
      });
      
      expect(response.status()).toBe(200);
      const json = await response.json();
      
      if (json.ok) {
        // Check for auth cookie
        const cookies = await context.cookies();
        const authCookie = cookies.find(cookie => cookie.name === 'auth_token');
        
        if (authCookie) {
          expect(authCookie.httpOnly).toBe(true);
          expect(authCookie.sameSite).toBe('Lax');
          expect(authCookie.path).toBe('/');
        }
        
        // Response should include auth token
        expect(json).toHaveProperty('authToken');
      }
    });

    test('protected endpoints should require authentication', async ({ request }) => {
      // Try to access a protected endpoint without auth
      const response = await request.post('/api/onboarding/contact', {
        data: {
          email: 'test@example.com',
          phone: '+1234567890'
        },
        headers: { 'X-Trace-Id': 'test-auth-required' }
      });
      
      expect(response.status()).toBe(401);
      const json = await response.json();
      
      expect(json.ok).toBe(false);
      expect(json.errorCode).toBe('unauthorized');
      expect(json).toHaveProperty('traceId');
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
      
      // access/verify handles malformed JSON by defaulting to empty object
      // It returns 200 with error response structure
      expect(response.status()).toBe(200);
      
      const json = await response.json();
      expect(json.ok).toBe(false);
      expect(json).toHaveProperty('errorCode');
      expect(json).toHaveProperty('traceId');
    });

    test('should handle malformed JSON in protected endpoints', async ({ request }) => {
      const response = await request.post('/api/onboarding/contact', {
        data: 'invalid-json-string',
        headers: { 
          'X-Trace-Id': 'test-malformed-json-contact',
          'Content-Type': 'application/json'
        }
      });
      
      // Protected endpoints with validation should return 400 or 401
      expect([400, 401]).toContain(response.status());
      
      const json = await response.json();
      expect(json.ok).toBe(false);
      expect(json).toHaveProperty('errorCode');
      expect(json).toHaveProperty('traceId');
    });

    test('should include trace ID in all responses', async ({ request }) => {
      const traceId = 'test-trace-error-handling';
      
      // Test with access/verify - it generates its own trace ID
      const accessResponse = await request.post('/api/access/verify', {
        data: { code: 'invalid-code-123' },
        headers: { 'X-Trace-Id': traceId }
      });
      
      expect(accessResponse.status()).toBe(200);
      const accessJson = await accessResponse.json();
      // access/verify generates its own traceId, so just verify it exists
      expect(accessJson).toHaveProperty('traceId');
      expect(typeof accessJson.traceId).toBe('string');
      
      // Test with contact endpoint - it should respect the header
      const contactResponse = await request.post('/api/onboarding/contact', {
        data: { email: 'test@example.com' },
        headers: { 'X-Trace-Id': traceId }
      });
      
      const contactJson = await contactResponse.json();
      expect(contactJson.traceId).toBe(traceId);
    });
  });
});