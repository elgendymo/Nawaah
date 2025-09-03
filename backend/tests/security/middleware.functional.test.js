// Functional tests for security middleware behavior
const express = require('express');
const request = require('supertest');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const MemoryStore = require('express-rate-limit').MemoryStore;

// Create isolated test app to avoid port conflicts and shared rate limiters
function createTestApp() {
  var testApp = express();
  
  // Apply same middleware as main server
  testApp.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }
  }));
  
  testApp.use(cors({
    origin: [
      'http://localhost:3000',
      'https://nawaah.vercel.app',
      'https://nawaah.vercel.app/'
    ].filter(function(origin) { return Boolean(origin) && origin !== ''; }),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
    optionsSuccessStatus: 200
  }));
  
  // Create fresh rate limiter for each test with new memory store
  var limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5, // Lower limit for testing
    standardHeaders: true,
    legacyHeaders: true, // Enable both for compatibility
    store: new MemoryStore() // Use a fresh memory store for each test
  });
  
  testApp.use('/api', limiter);
  testApp.use(express.json({ limit: '1mb' }));
  testApp.use(express.urlencoded({ extended: true }));
  
  // Test routes
  testApp.get('/health', function(req, res) {
    res.json({ status: 'OK', timestamp: new Date().toISOString() });
  });
  
  testApp.post('/api/auth/login', function(req, res) {
    res.json({ message: 'test endpoint' });
  });
  
  testApp.get('/api/test', function(req, res) {
    res.json({ message: 'test' });
  });
  
  // Error handling
  testApp.use(function(err, req, res, _next) {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ error: 'Invalid JSON' });
    }
    res.status(500).json({ error: 'Internal server error' });
  });
  
  return testApp;
}

describe('Security Middleware Functional Tests', function() {
  var app;

  beforeEach(function() {
    app = createTestApp();
  });

  describe('Helmet Security Headers', function() {
    test('should include X-Content-Type-Options header', async function() {
      var response = await request(app).get('/health');
      
      expect(response.headers['x-content-type-options']).toBe('nosniff');
    });

    test('should include X-Frame-Options header', async function() {
      var response = await request(app).get('/health');
      
      expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
    });

    test('should include X-XSS-Protection header', async function() {
      var response = await request(app).get('/health');
      
      expect(response.headers['x-xss-protection']).toBe('0');
    });

    test('should include Referrer-Policy header', async function() {
      var response = await request(app).get('/health');
      
      expect(response.headers['referrer-policy']).toBe('no-referrer');
    });

    test('should not include X-Powered-By header', async function() {
      var response = await request(app).get('/health');
      
      expect(response.headers['x-powered-by']).toBeUndefined();
    });
  });

  describe('CORS Configuration', function() {
    test('should include CORS headers for allowed origin', async function() {
      var response = await request(app)
        .get('/health')
        .set('Origin', 'http://localhost:3000');
      
      expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3000');
      expect(response.headers['access-control-allow-credentials']).toBe('true');
    });

    test('should handle preflight OPTIONS request', async function() {
      var response = await request(app)
        .options('/api/auth/login')
        .set('Origin', 'http://localhost:3000')
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'Content-Type,Authorization');
      
      expect(response.status).toBe(200);
      expect(response.headers['access-control-allow-methods']).toContain('POST');
      expect(response.headers['access-control-allow-headers']).toContain('Content-Type');
      expect(response.headers['access-control-allow-headers']).toContain('Authorization');
    });

    test('should reject requests from unauthorized origins', async function() {
      var response = await request(app)
        .get('/health')
        .set('Origin', 'https://malicious-site.com');
      
      expect(response.headers['access-control-allow-origin']).toBeUndefined();
    });

    test('should allow requests without Origin header', async function() {
      var response = await request(app).get('/health');
      
      expect(response.status).toBe(200);
    });
  });

  describe('Rate Limiting Behavior', function() {
    test('should allow requests under the limit', async function() {
      var responses = [];
      
      // Make 3 requests (under the 5 request limit)
      for (var i = 0; i < 3; i++) {
        var response = await request(app).get('/api/test');
        responses.push(response);
      }
      
      // All requests should succeed
      responses.forEach(function(response){
        expect(response.status).toBe(200);
        expect(response.status).not.toBe(429); // Not rate limited
      });
    }, 10000); // Increase timeout to 10 seconds

    test('should include rate limit headers', async function() {
      var response = await request(app).get('/api/test');
      
      // Check for either standard or legacy headers
      var hasStandardHeaders = response.headers['ratelimit-limit'] || response.headers['x-ratelimit-limit'];
      var hasRemainingHeader = response.headers['ratelimit-remaining'] || response.headers['x-ratelimit-remaining'];
      var hasResetHeader = response.headers['ratelimit-reset'] || response.headers['x-ratelimit-reset'];
      
      expect(hasStandardHeaders).toBeDefined();
      expect(hasRemainingHeader).toBeDefined();
      expect(hasResetHeader).toBeDefined();
    });

    test('rate limiting should not apply to non-API routes', async function() {
      var response = await request(app).get('/health');
      
      // Health endpoint should not have rate limit headers
      expect(response.headers['x-ratelimit-limit']).toBeUndefined();
      expect(response.status).toBe(200);
    });

    test('should enforce rate limiting after exceeding limit', async function() {
      // Create app with shorter window for testing
      var testApp = express();
      var testLimiter = rateLimit({
        windowMs: 1000, // 1 second window for faster testing
        max: 5,
        standardHeaders: true,
        legacyHeaders: true,
        skipSuccessfulRequests: false,
        skipFailedRequests: false,
        store: new MemoryStore() // Use a fresh memory store for each test
      });

      testApp.use('/api', testLimiter);
      testApp.get('/api/test', function(req, res) {
        res.json({ message: 'test' });
      });

      var responses = [];
      
      try {
        // Make 6 sequential requests to exceed the 5 request limit
        for (var i = 0; i < 6; i++) {
          var response = await request(testApp)
            .get('/api/test')
            .timeout(2000); // 2 second timeout per request
          responses.push(response);
        }

        // First 5 should succeed, 6th should be rate limited
        var successfulResponses = responses.filter(function(response) {
          return response.status === 200;
        });
        var rateLimitedResponses = responses.filter(function(response) {
          return response.status === 429;
        });

        expect(successfulResponses.length).toBe(5);
        expect(rateLimitedResponses.length).toBe(1);

        // Rate limited response should include appropriate headers
        var rateLimitedResponse = rateLimitedResponses[0];
        var limitHeader = rateLimitedResponse.headers['ratelimit-limit'] || rateLimitedResponse.headers['x-ratelimit-limit'];
        var remainingHeader = rateLimitedResponse.headers['ratelimit-remaining'] || rateLimitedResponse.headers['x-ratelimit-remaining'];

        expect(limitHeader).toBe('5');
        expect(remainingHeader).toBe('0');
      } catch (error) {
        // If timeout or other error, fail gracefully
        console.error('Rate limiting test error:', error.message);
        throw error;
      }
    }, 15000); // Increase test timeout to 15 seconds

    test('should reset rate limit after window expires', async function() {
      // Create app with very short window for testing
      var shortWindowApp = express();
      var shortLimiter = rateLimit({
        windowMs: 100, // 100ms window
        max: 2,
        standardHeaders: true,
        store: new MemoryStore() // Use fresh memory store for this test
      });
      
      shortWindowApp.use('/api', shortLimiter);
      shortWindowApp.get('/api/test', function(req, res) {
        res.json({ message: 'test' });
      });
      
      // Hit the limit
      await request(shortWindowApp).get('/api/test');
      await request(shortWindowApp).get('/api/test');
      var limitedResponse = await request(shortWindowApp).get('/api/test');
      expect(limitedResponse.status).toBe(429);
      
      // Wait for window to reset
      await new Promise(function(resolve) { setTimeout(resolve, 150); });
      
      // Should be able to make requests again
      var resetResponse = await request(shortWindowApp).get('/api/test');
      expect(resetResponse.status).toBe(200);
    }, 10000); // Increase timeout to 10 seconds
  });

  describe('Middleware Error Handling', function() {
    test('should handle malformed JSON gracefully', async function() {
      // Create fresh app for this test to avoid rate limiting interference
      var testApp = createTestApp();
      
      var response = await request(testApp)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{"invalid": json}'); // Malformed JSON
      
      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Invalid JSON');
    });

    test('should handle oversized requests', async function() {
      var testApp = createTestApp();
      var largePayload = 'x'.repeat(1024 * 1024 * 2); // 2MB payload
      
      var response = await request(testApp)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send(JSON.stringify({ data: largePayload }));
      
      // Expect either 413 (payload too large) or 500 (server error from size)
      expect([413, 500]).toContain(response.status);
      if (response.status === 500) {
        expect(response.body.error).toContain('error');
      }
    });

    test('should handle missing Content-Type header', async function() {
      var testApp = createTestApp();
      
      var response = await request(testApp)
        .post('/api/auth/login')
        .send('some data');
      
      // Should not crash the server
      expect(response.status).not.toBe(500);
      expect([200, 400, 404]).toContain(response.status);
    });

    test('should handle CORS preflight errors gracefully', async function() {
      var testApp = createTestApp();
      
      var response = await request(testApp)
        .options('/api/auth/login')
        .set('Origin', 'https://malicious-site.com')
        .set('Access-Control-Request-Method', 'POST');
      
      // Should reject but not crash
      expect(response.status).not.toBe(500);
    });
  });

  describe('Security Headers Integration', function() {
    test('should combine helmet and CORS headers correctly', async function() {
      var response = await request(app)
        .get('/health')
        .set('Origin', 'http://localhost:3000');
      
      // Should have both helmet and CORS headers
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    });

    test('should maintain security headers on error responses', async function() {
      var response = await request(app).get('/api/nonexistent');
      
      // Security headers should be present even on 404
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
    });
  });

  describe('Middleware Order and Dependencies', function() {
    test('should process security middleware before route handlers', async function() {
      var response = await request(app)
        .get('/health')
        .set('Origin', 'http://localhost:3000');
      
      // If middleware is processed correctly, we should get proper headers
      expect(response.status).toBe(200);
      expect(response.headers['x-content-type-options']).toBeDefined();
      expect(response.headers['access-control-allow-origin']).toBeDefined();
    });

    test('should handle middleware chain interruption gracefully', async function() {
      // Test with invalid method to see if middleware chain handles it
      var response = await request(app)
        .patch('/api/auth/login') // PATCH not in allowed methods
        .set('Origin', 'http://localhost:3000');
      
      // Should still include security headers even if method not allowed
      expect(response.headers['x-content-type-options']).toBeDefined();
    });
  });
});

