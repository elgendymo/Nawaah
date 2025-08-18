/**
 * Environment setup for integration tests
 */

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.TEST_BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3002';
process.env.INTERNAL_API_KEY = process.env.INTERNAL_API_KEY || 'dev-internal-key-not-secure';
process.env.ADMIN_API_KEY = process.env.ADMIN_API_KEY || process.env.INTERNAL_API_KEY || 'dev-admin-key-not-secure';

// Suppress console logs during tests unless explicitly enabled
if (!process.env.VERBOSE_TESTS) {
  const originalLog = console.log;
  const originalWarn = console.warn;
  const originalError = console.error;
  
  console.log = (...args) => {
    // Only show test-specific logs (starting with emoji or "✅")
    const message = args[0];
    if (typeof message === 'string' && (message.match(/^[🎯🔍📝👨⏰🧹✅❌🎉⚠️🚀]/))) {
      originalLog(...args);
    }
  };
  
  console.warn = (...args) => {
    // Always show warnings
    originalWarn(...args);
  };
  
  console.error = (...args) => {
    // Always show errors
    originalError(...args);
  };
}