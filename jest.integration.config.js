/** @type {import('jest').Config} */
module.exports = {
  displayName: 'Integration Tests',
  testEnvironment: 'node',
  testMatch: [
    '<rootDir>/tests/integration/**/*.test.js'
  ],
  setupFilesAfterEnv: [
    '<rootDir>/tests/integration/setup.js'
  ],
  testTimeout: 60000, // 60 seconds per test
  verbose: true,
  collectCoverage: false, // Disable for integration tests
  maxConcurrency: 1, // Run tests sequentially to avoid conflicts
  testSequencer: '<rootDir>/tests/integration/sequencer.js',
  globalSetup: '<rootDir>/tests/integration/globalSetup.js',
  globalTeardown: '<rootDir>/tests/integration/globalTeardown.js',
  reporters: [
    'default',
    ['jest-html-reporters', {
      publicPath: './tests/integration/reports',
      filename: 'integration-test-report.html',
      expand: true,
      hideIcon: false,
      pageTitle: 'Nawaah Integration Test Report'
    }]
  ],
  bail: false, // Continue running tests even if some fail
  forceExit: true, // Force exit after tests complete
  detectOpenHandles: true, // Help identify async operations that prevent exit
  errorOnDeprecated: false,
  
  // Environment variables for tests
  setupFiles: ['<rootDir>/tests/integration/env.js']
};