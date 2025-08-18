#!/usr/bin/env node

/**
 * Test script for matching API endpoints
 * Tests the matching system APIs directly without full authentication flow
 */

const fetch = require('node-fetch');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3002';
const API_KEY = process.env.INTERNAL_API_KEY || 'dev-internal-key-not-secure';
const CRON_SECRET = process.env.CRON_SECRET || 'dev-cron-secret-not-secure';

class MatchingApiTester {
  constructor() {
    this.results = [];
  }

  async runAllTests() {
    console.log('🚀 Starting Matching API Tests...\n');
    
    try {
      // Test 1: Health check
      await this.testHealthCheck();
      
      // Test 2: Batch match generation
      await this.testBatchMatching();
      
      // Test 3: Daily cron job
      await this.testDailyCron();
      
      // Test 4: Verify access code still works
      await this.testAccessCodeVerification();

      console.log('\n📊 Test Results Summary:');
      this.results.forEach((result, i) => {
        const status = result.success ? '✅' : '❌';
        console.log(`${i + 1}. ${status} ${result.test}: ${result.message}`);
      });
      
      const passedTests = this.results.filter(r => r.success).length;
      console.log(`\n🎯 Overall: ${passedTests}/${this.results.length} tests passed`);
      
      if (passedTests === this.results.length) {
        console.log('🎉 All tests passed! The matching system APIs are working correctly.\n');
      } else {
        console.log('⚠️  Some tests failed. Check the implementation.\n');
      }
      
    } catch (error) {
      console.error('❌ Test execution failed:', error.message);
      process.exit(1);
    }
  }

  async testHealthCheck() {
    console.log('🏥 Testing Health Check...');
    
    try {
      const response = await this.apiCall('GET', '/api/health');
      
      if (response.status === 'ok') {
        this.results.push({
          test: 'Health Check',
          success: true,
          message: `API is healthy (${response.uptime})`
        });
        console.log('   ✅ API is healthy');
      } else {
        this.results.push({
          test: 'Health Check',
          success: false,
          message: 'API returned unhealthy status'
        });
        console.log('   ❌ API is unhealthy');
      }
    } catch (error) {
      this.results.push({
        test: 'Health Check',
        success: false,
        message: error.message
      });
      console.log('   ❌ Health check failed:', error.message);
    }
  }

  async testBatchMatching() {
    console.log('🔄 Testing Batch Match Generation...');
    
    try {
      const response = await this.apiCall('POST', '/api/matches/trigger-batch', {
        communityPoolId: '1',
        matchRound: Math.floor(Date.now() / 1000),
        apiKey: API_KEY
      });
      
      if (response.success) {
        this.results.push({
          test: 'Batch Matching',
          success: true,
          message: `Processed community pool ${response.communityPoolId}`
        });
        console.log('   ✅ Batch matching completed successfully');
        console.log(`      Community Pool: ${response.communityPoolId}`);
        console.log(`      Match Round: ${response.matchRound}`);
      } else {
        this.results.push({
          test: 'Batch Matching',
          success: false,
          message: response.message || 'Unknown error'
        });
        console.log('   ❌ Batch matching failed:', response.message);
      }
    } catch (error) {
      this.results.push({
        test: 'Batch Matching',
        success: false,
        message: error.message
      });
      console.log('   ❌ Batch matching error:', error.message);
    }
  }

  async testDailyCron() {
    console.log('⏰ Testing Daily Cron Job...');
    
    try {
      const response = await this.apiCall('POST', '/api/cron/daily-matching', {
        secret: CRON_SECRET
      });
      
      if (response.success) {
        this.results.push({
          test: 'Daily Cron',
          success: true,
          message: `Completed in ${response.duration}ms`
        });
        console.log('   ✅ Daily optimization completed');
        console.log(`      Duration: ${response.duration}ms`);
      } else {
        this.results.push({
          test: 'Daily Cron',
          success: false,
          message: response.message || 'Unknown error'
        });
        console.log('   ❌ Daily cron failed:', response.message);
      }
    } catch (error) {
      this.results.push({
        test: 'Daily Cron',
        success: false,
        message: error.message
      });
      console.log('   ❌ Daily cron error:', error.message);
    }
  }

  async testAccessCodeVerification() {
    console.log('🎟️  Testing Access Code Verification...');
    
    try {
      // Test with a known test access code
      const response = await this.apiCall('POST', '/api/auth/verify-code', {
        accessCode: 'TEST001'
      });
      
      if (response.valid) {
        this.results.push({
          test: 'Access Code Verification',
          success: true,
          message: `TEST001 is valid (Community: ${response.communityPool?.name || 'Unknown'})`
        });
        console.log('   ✅ Access code verification working');
        console.log(`      Community Pool: ${response.communityPool?.name || 'Unknown'}`);
      } else {
        this.results.push({
          test: 'Access Code Verification',
          success: false,
          message: 'TEST001 not found or invalid'
        });
        console.log('   ❌ Access code verification failed');
      }
    } catch (error) {
      this.results.push({
        test: 'Access Code Verification',
        success: false,
        message: error.message
      });
      console.log('   ❌ Access code verification error:', error.message);
    }
  }

  async apiCall(method, endpoint, data = null) {
    const url = `${BASE_URL}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      'User-Agent': 'MatchingApiTester/1.0'
    };
    
    // Add API key for internal endpoints
    if (endpoint.includes('/trigger-batch')) {
      headers['x-api-key'] = API_KEY;
    }
    
    // Add authorization for cron endpoints
    if (endpoint.includes('/cron/')) {
      headers['authorization'] = `Bearer ${CRON_SECRET}`;
    }
    
    const options = {
      method,
      headers
    };
    
    if (data && (method === 'POST' || method === 'PUT')) {
      options.body = JSON.stringify(data);
    }
    
    const response = await fetch(url, options);
    const result = await response.json();
    
    if (!response.ok && !result.success) {
      throw new Error(`HTTP ${response.status}: ${result.error || result.message || 'Unknown error'}`);
    }
    
    return result;
  }
}

// Run the test if this script is executed directly
if (require.main === module) {
  const tester = new MatchingApiTester();
  tester.runAllTests().catch(error => {
    console.error('Test execution failed:', error);
    process.exit(1);
  });
}

module.exports = MatchingApiTester;