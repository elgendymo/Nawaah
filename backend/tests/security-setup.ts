import './setup';

// Additional security test configurations
beforeAll(() => {
  // Ensure security headers are enabled
  process.env.SECURITY_HEADERS_ENABLED = 'true';

  // Set strict security mode for testing
  process.env.SECURITY_MODE = 'strict';

  // Enable all security middleware
  process.env.ENABLE_RATE_LIMITING = 'true';
  process.env.ENABLE_CORS_VALIDATION = 'true';
  process.env.ENABLE_INPUT_SANITIZATION = 'true';
});

// Mock external security services
jest.mock('snyk', () => ({
  test: jest.fn().mockResolvedValue({ vulnerabilities: [] })
}));

// Security test utilities
global.securityTestUtils = {
  generateMaliciousPayload: (type: string) => {
    const payloads = {
      xss: '<script>alert("xss")</script>',
      sql: "'; DROP TABLE users; --",
      nosql: { $gt: '' },
      ldap: '*)(&(objectClass=*)',
      xpath: "' or '1'='1",
      command: '; cat /etc/passwd'
    };
    return payloads[type] || '';
  },

  generateLargePayload: (size: number) => 'A'.repeat(size),

  createInvalidJWT: () => 'invalid.jwt.token'
};
