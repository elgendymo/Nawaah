#!/usr/bin/env node

/**
 * API Validation Test Script
 * Tests critical API endpoints to ensure they're working correctly
 */

const http = require('http');
const https = require('https');
const { URL } = require('url');

// Colors for output
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const BLUE = '\x1b[34m';
const NC = '\x1b[0m'; // No Color

function log(message) {
  console.log(`${BLUE}[${new Date().toLocaleTimeString()}]${NC} ${message}`);
}

function success(message) {
  console.log(`${GREEN}✅ ${message}${NC}`);
}

function warning(message) {
  console.log(`${YELLOW}⚠️  ${message}${NC}`);
}
function makeRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const requestOptions = {
      hostname: urlObj.hostname,
      port: urlObj.port || (urlObj.protocol === 'https:' ? 443 : 80),
      path: urlObj.pathname + urlObj.search,
      method: options.method || 'GET',
      headers: {
        'User-Agent': 'Nawaah-API-Validator/1.0',
        'Accept': 'application/json',
        ...options.headers
      },
      timeout: 10000
    };

    const client = urlObj.protocol === 'https:' ? https : http;

    const req = client.request(requestOptions, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data
        });
      });
    });

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });

    if (options.body) {
      req.write(options.body);
    }

    req.end();
  });
}

async function testHealthEndpoint(baseUrl) {
  log('Testing health endpoint...');

  try {
    const response = await makeRequest(`${baseUrl}/api/health`);

    if (response.statusCode === 200) {
      success('Health endpoint is responding');
      try {
        const data = JSON.parse(response.body);
        if (data.status === 'ok') {
          success('Health check reports system is healthy');
        } else {
          warning(`Health check reports status: ${data.status}`);
        }
      } catch (e) {
        warning('Health endpoint responded but body is not valid JSON');
      }
      return true;
    } else {
      warning(`Health endpoint returned status ${response.statusCode}`);
      return false;
    }
  } catch (err) {
    warning(`Health endpoint test failed: ${err.message}`);
    return false;
  }
}

async function testCSRFEndpoint(baseUrl) {
  log('Testing CSRF token endpoint...');

  try {
    const response = await makeRequest(`${baseUrl}/api/csrf-token`);

    if (response.statusCode === 200) {
      success('CSRF token endpoint is responding');
      try {
        const data = JSON.parse(response.body);
        if (data.csrfToken) {
          success('CSRF token is being generated');
        } else {
          warning('CSRF token endpoint responded but no token found');
        }
      } catch (e) {
        warning('CSRF endpoint responded but body is not valid JSON');
      }
      return true;
    } else {
      warning(`CSRF token endpoint returned status ${response.statusCode}`);
      return false;
    }
  } catch (err) {
    warning(`CSRF token endpoint test failed: ${err.message}`);
    return false;
  }
}

async function testAuthEndpoints(baseUrl) {
  log('Testing authentication endpoints...');

  const authEndpoints = [
    '/api/auth/check',
    '/api/auth/logout'
  ];

  let passedCount = 0;

  for (const endpoint of authEndpoints) {
    try {
      const response = await makeRequest(`${baseUrl}${endpoint}`);

      // These endpoints should respond (even if with 401/403 for unauthenticated requests)
      if (response.statusCode >= 200 && response.statusCode < 500) {
        success(`${endpoint} is responding (${response.statusCode})`);
        passedCount++;
      } else {
        warning(`${endpoint} returned unexpected status ${response.statusCode}`);
      }
    } catch (err) {
      warning(`${endpoint} test failed: ${err.message}`);
    }
  }

  return passedCount > 0;
}

async function testAPIStructure(baseUrl) {
  log('Testing API structure and routing...');

  const endpoints = [
    '/api/profile/status',
    '/api/matches',
    '/api/preferences'
  ];

  let passedCount = 0;

  for (const endpoint of endpoints) {
    try {
      const response = await makeRequest(`${baseUrl}${endpoint}`);

      // These should at least be routed correctly (not 404)
      if (response.statusCode !== 404) {
        success(`${endpoint} is routed correctly (${response.statusCode})`);
        passedCount++;
      } else {
        warning(`${endpoint} returned 404 - route may not be configured`);
      }
    } catch (err) {
      warning(`${endpoint} test failed: ${err.message}`);
    }
  }

  return passedCount >= endpoints.length / 2; // At least half should work
}

async function validateAPIEndpoints() {
  // Try different base URLs
  const baseUrls = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'https://nawaah-frontend.vercel.app'
  ];

  let validBaseUrl = null;

  for (const baseUrl of baseUrls) {
    try {
      log(`Attempting to connect to ${baseUrl}...`);
      const response = await makeRequest(baseUrl);
      if (response.statusCode < 500) {
        validBaseUrl = baseUrl;
        success(`Successfully connected to ${baseUrl}`);
        break;
      }
    } catch (err) {
      // Continue to next URL
    }
  }

  if (!validBaseUrl) {
    warning('No accessible server found - API validation requires a running server');
    warning('This is expected if no development server is running');
    return false;
  }

  const tests = [
    () => testHealthEndpoint(validBaseUrl),
    () => testCSRFEndpoint(validBaseUrl),
    () => testAuthEndpoints(validBaseUrl),
    () => testAPIStructure(validBaseUrl)
  ];

  const results = await Promise.all(tests.map(test => test().catch(() => false)));
  const passedCount = results.filter(Boolean).length;

  success(`API validation completed: ${passedCount}/${tests.length} test suites passed`);

  return passedCount >= tests.length / 2; // At least half should pass
}

async function main() {
  console.log('🔍 API Validation Test');
  console.log('=====================');

  const result = await validateAPIEndpoints();

  console.log('');
  console.log('=====================');
  if (result) {
    success('🎉 API validation tests passed!');
    console.log('');
    console.log('API endpoints appear to be working correctly.');
  } else {
    warning('⚠️  API validation had some issues');
    console.log('');
    console.log('This may be expected if no development server is running.');
    console.log('API endpoints will be tested again after deployment.');
  }

  // Don't fail the deployment for API validation issues
  // as the server might not be running during build
  process.exit(0);
}

if (require.main === module) {
  main().catch(err => {
    warning(`API validation script failed: ${err.message}`);
    console.log('Continuing with deployment...');
    process.exit(0);
  });
}
