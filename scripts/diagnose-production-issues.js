#!/usr/bin/env node

/**
 * Production Diagnostic Script for Nawaah API Issues
 * Helps identify why CSRF token returns 404 and verify-code returns 400
 */

const axios = require('axios');

const PRODUCTION_URL = 'https://nawaah.vercel.app';
const TEST_ACCESS_CODE = 'DEMO002';

async function runDiagnostics() {
  console.log('🔍 Nawaah Production API Diagnostics');
  console.log('=====================================\n');

  const results = {
    health: null,
    csrf: null,
    verifyCode: null,
    cors: null,
    headers: null
  };

  // 1. Test Health Endpoint
  console.log('1. Testing Health Endpoint...');
  try {
    const response = await axios.get(`${PRODUCTION_URL}/api/health`, {
      timeout: 10000,
      validateStatus: () => true // Don't throw on any status
    });
    results.health = {
      status: response.status,
      data: response.data,
      headers: response.headers
    };
    console.log(`   ✅ Health check: ${response.status} ${response.statusText}`);
  } catch (error) {
    results.health = { error: error.message };
    console.log(`   ❌ Health check failed: ${error.message}`);
  }

  // 2. Test CSRF Token Endpoint
  console.log('\n2. Testing CSRF Token Endpoint...');
  try {
    const response = await axios.get(`${PRODUCTION_URL}/api/csrf-token`, {
      timeout: 10000,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Nawaah-Diagnostic/1.0'
      },
      validateStatus: () => true
    });
    results.csrf = {
      status: response.status,
      data: response.data,
      headers: Object.keys(response.headers)
    };
    console.log(`   Status: ${response.status} ${response.statusText}`);
    if (response.status === 404) {
      console.log('   ❌ CSRF endpoint returning 404 - API route not found');
    } else if (response.status === 200) {
      console.log('   ✅ CSRF endpoint accessible');
    } else {
      console.log(`   ⚠️  Unexpected status: ${response.status}`);
    }
  } catch (error) {
    results.csrf = { error: error.message };
    console.log(`   ❌ CSRF request failed: ${error.message}`);
  }

  // 3. Test CORS Preflight
  console.log('\n3. Testing CORS Configuration...');
  try {
    const response = await axios.options(`${PRODUCTION_URL}/api/auth/verify-code`, {
      headers: {
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'Content-Type',
        'Origin': 'https://nawaah.vercel.app'
      },
      timeout: 10000,
      validateStatus: () => true
    });
    results.cors = {
      status: response.status,
      headers: {
        'access-control-allow-origin': response.headers['access-control-allow-origin'],
        'access-control-allow-methods': response.headers['access-control-allow-methods'],
        'access-control-allow-headers': response.headers['access-control-allow-headers'],
        'access-control-allow-credentials': response.headers['access-control-allow-credentials']
      }
    };
    console.log(`   CORS preflight: ${response.status}`);
    console.log(`   Allow Origin: ${response.headers['access-control-allow-origin'] || 'Not set'}`);
    console.log(`   Allow Methods: ${response.headers['access-control-allow-methods'] || 'Not set'}`);
  } catch (error) {
    results.cors = { error: error.message };
    console.log(`   ❌ CORS test failed: ${error.message}`);
  }

  // 4. Test Verify Code Endpoint (without CSRF)
  console.log('\n4. Testing Verify Code Endpoint (without CSRF)...');
  try {
    const response = await axios.post(`${PRODUCTION_URL}/api/auth/verify-code`, {
      accessCode: TEST_ACCESS_CODE
    }, {
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Nawaah-Diagnostic/1.0'
      },
      timeout: 10000,
      validateStatus: () => true
    });
    results.verifyCode = {
      status: response.status,
      data: response.data,
      headers: Object.keys(response.headers)
    };
    console.log(`   Status: ${response.status} ${response.statusText}`);
    if (response.status === 400) {
      console.log(`   ❌ Bad Request - Response: ${JSON.stringify(response.data)}`);
    } else if (response.status === 200) {
      console.log('   ✅ Verify code successful');
    }
  } catch (error) {
    results.verifyCode = { error: error.message };
    console.log(`   ❌ Verify code request failed: ${error.message}`);
  }

  // 5. Test API Route Structure
  console.log('\n5. Testing API Route Structure...');
  const endpoints = [
    '/api/csrf-token',
    '/api/auth/verify-code',
    '/api/auth/login',
    '/api/health'
  ];

  for (const endpoint of endpoints) {
    try {
      const response = await axios.get(`${PRODUCTION_URL}${endpoint}`, {
        timeout: 5000,
        validateStatus: () => true
      });
      const status = response.status;
      if (status === 404) {
        console.log(`   ❌ ${endpoint}: 404 (Route not found)`);
      } else if (status === 405) {
        console.log(`   ✅ ${endpoint}: 405 (Method not allowed - route exists)`);
      } else {
        console.log(`   ✅ ${endpoint}: ${status} (Route accessible)`);
      }
    } catch (error) {
      console.log(`   ❌ ${endpoint}: Request failed - ${error.message}`);
    }
  }

  // Summary and Recommendations
  console.log('\n📋 Diagnostic Summary & Recommendations');
  console.log('=========================================');

  if (results.csrf?.status === 404) {
    console.log('🚨 CRITICAL: CSRF endpoint returns 404');
    console.log('   Possible causes:');
    console.log('   - API routes not properly deployed to Vercel');
    console.log('   - File structure issue (pages/api vs app/api)');
    console.log('   - Build or deployment configuration problem');
    console.log('   - Environment-specific code preventing route registration');
  }

  if (results.verifyCode?.status === 400) {
    console.log('🚨 CRITICAL: Verify code returns 400');
    console.log('   Possible causes:');
    console.log('   - Database connection failure (Supabase misconfigured)');
    console.log('   - Missing environment variables in production');
    console.log('   - CSRF token validation failing');
    console.log('   - SQLite fallback failing on serverless environment');
  }

  console.log('\n🔧 Recommended Actions:');
  console.log('1. Check Vercel deployment logs for build errors');
  console.log('2. Verify all environment variables are set in Vercel dashboard');
  console.log('3. Ensure Supabase connection works in production');
  console.log('4. Test API routes independently without CSRF requirement');
  console.log('5. Check if pages/api routes are being built correctly');

  return results;
}

// Run diagnostics if called directly
if (require.main === module) {
  runDiagnostics().catch(console.error);
}

module.exports = { runDiagnostics };
