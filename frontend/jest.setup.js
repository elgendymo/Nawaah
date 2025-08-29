import '@testing-library/jest-dom';
import { configure } from '@testing-library/react';
import { toHaveNoViolations } from 'jest-axe';

// Extend Jest matchers
expect.extend(toHaveNoViolations);

// Configure testing library
configure({ testIdAttribute: 'data-testid' });

// Suppress specific React warnings that are out of our control
const originalError = console.error;
beforeAll(() => {
  console.error = (...args) => {
    if (
      typeof args[0] === 'string' &&
      (args[0].includes('ReactDOMTestUtils.act') ||
       args[0].includes('Warning: An update to') ||
       args[0].includes('not wrapped in act') ||
       args[0].includes('Error generating match preview') ||
       args[0].includes('Error fetching seeker data') ||
       args[0].includes('Error inserting match') ||
       args[0].includes('Error generating matches for seeker') ||
       args[0].includes('Network timeout') ||
       args[0].includes('Seeker profile is incomplete') ||
       args[0].includes('User community pool not found'))
    ) {
      return;
    }
    originalError.call(console, ...args);
  };
});

afterAll(() => {
  console.error = originalError;
});

// Mock Next.js router
jest.mock('next/router', () => ({
  useRouter() {
    return {
      route: '/',
      pathname: '/',
      query: '',
      asPath: '/',
      push: jest.fn(),
      pop: jest.fn(),
      reload: jest.fn(),
      back: jest.fn(),
      prefetch: jest.fn(() => null),
      beforePopState: jest.fn(() => null),
      events: {
        on: jest.fn(),
        off: jest.fn(),
        emit: jest.fn(),
      },
    };
  },
}));

// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  useRouter() {
    return {
      push: jest.fn(),
      replace: jest.fn(),
      refresh: jest.fn(),
      back: jest.fn(),
      forward: jest.fn(),
      prefetch: jest.fn(),
    };
  },
  useSearchParams() {
    return new URLSearchParams();
  },
  usePathname() {
    return '/';
  },
}));

// Mock environment variables
process.env.NEXT_PUBLIC_API_URL = 'http://localhost:3001';
process.env.NEXT_PUBLIC_FRONTEND_URL = process.env.LOCALHOST || 'http://localhost:3000';

// Global security test utilities
  global.securityTestUtils = {
    generateXSSPayload: () => '<script>alert("xss")</script>',
    generateLongString: (length) => 'A'.repeat(length),
    generateSQLInjection: () => "'; DROP TABLE users; --",
    createMockResponse: (data, status = 200) => ({
      data,
      status,
      statusText: status === 200 ? 'OK' : 'Error',
      headers: {},
    }),
  };

// Mock DOMPurify for testing
jest.mock('dompurify', () => ({
  sanitize: jest.fn((dirty) => dirty),
  addHook: jest.fn(),
  removeHook: jest.fn(),
}));

// Mock axios for API calls
jest.mock('axios', () => ({
  create: jest.fn(() => ({
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() },
    },
  })),
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  delete: jest.fn(),
}));

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(), // deprecated
    removeListener: jest.fn(), // deprecated
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
});

// Mock IntersectionObserver
global.IntersectionObserver = class IntersectionObserver {
  constructor() {}
  observe() { return null; }
  disconnect() { return null; }
  unobserve() { return null; }
};
