/**
 * Jest Setup for Integration Tests
 */

// Extend Jest with additional matchers
expect.extend({
  toBeValidMatchScore(received) {
    const pass = received >= 70 && received <= 100;
    if (pass) {
      return {
        message: () => `expected ${received} not to be a valid match score`,
        pass: true,
      };
    } else {
      return {
        message: () => `expected ${received} to be a valid match score (70-100)`,
        pass: false,
      };
    }
  },
  
  toBeValidCompatibilityReason(received) {
    const pass = received && 
                 typeof received.note === 'string' && 
                 received.note.length > 0 &&
                 typeof received.contribution === 'number';
    if (pass) {
      return {
        message: () => `expected ${JSON.stringify(received)} not to be a valid compatibility reason`,
        pass: true,
      };
    } else {
      return {
        message: () => `expected ${JSON.stringify(received)} to be a valid compatibility reason`,
        pass: false,
      };
    }
  }
});

// Global test utilities
global.testUtils = {
  sleep: (ms) => new Promise(resolve => setTimeout(resolve, ms)),
  
  extractAuthToken: (response) => {
    const cookies = response.headers['set-cookie'];
    if (!cookies) return null;
    
    const authCookie = cookies.find(cookie => cookie.startsWith('auth_token='));
    if (!authCookie) return null;
    
    return authCookie.split('=')[1].split(';')[0];
  },
  
  generateTestEmail: (prefix = 'test') => {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `${prefix}.${timestamp}.${random}@test.nawaah.local`;
  },
  
  logTestProgress: (message) => {
    console.log(`🧪 ${message}`);
  },
  
  validateMatchResponse: (response) => {
    expect(response.body.success).toBe(true);
    expect(response.body.matches).toBeDefined();
    expect(Array.isArray(response.body.matches)).toBe(true);
    
    response.body.matches.forEach(match => {
      expect(match.compatibilityScore).toBeValidMatchScore();
      expect(match.reasons).toBeDefined();
      expect(Array.isArray(match.reasons)).toBe(true);
      
      match.reasons.forEach(reason => {
        expect(reason).toBeValidCompatibilityReason();
      });
    });
  }
};

// Set longer timeout for integration tests
jest.setTimeout(60000);

// Log test start
console.log('🚀 Integration test setup complete');
console.log(`📅 Test run started at: ${new Date().toISOString()}`);
console.log(`🌐 Base URL: ${process.env.TEST_BASE_URL || 'http://localhost:3002'}`);