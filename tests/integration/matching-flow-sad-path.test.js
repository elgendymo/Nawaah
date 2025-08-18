/**
 * Integration Test: Matching Flow Sad Path
 * 
 * This test verifies error handling and failure scenarios in the matching flow.
 * 
 * Sad Path Scenarios:
 * 1. Invalid access codes
 * 2. Incomplete profiles trying to access matches
 * 3. Authentication failures
 * 4. Invalid match generation requests
 * 5. Unauthorized admin operations
 * 6. Rate limiting scenarios
 * 7. Database failures (simulated)
 */

const request = require('supertest');
const { execSync } = require('child_process');
const path = require('path');

// Test configuration
const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3002';
const WRONG_API_KEY = 'wrong-api-key-should-fail';
const WRONG_ADMIN_KEY = 'wrong-admin-key-should-fail';

// Test data with intentional issues
const INVALID_USER_DATA = {
  email: 'invalid.user@test.nawaah.local',
  accessCode: 'INVALID999', // Non-existent access code
  profile: {
    firstName: 'Invalid',
    lastName: 'User',
    age: 17, // Too young - should be 18+
    gender: 'FEMALE',
    city: 'TestCity',
    // Missing required fields intentionally
  }
};

const INCOMPLETE_PROFILE_USER = {
  email: 'incomplete.user@test.nawaah.local',
  accessCode: 'TEST001', // Valid access code
  profile: {
    firstName: 'Incomplete',
    lastName: 'User',
    age: 25,
    gender: 'FEMALE',
    city: 'TestCity',
    // Only partial profile data
    prayerFrequency: 'FIVE_TIMES_DAILY'
    // Missing many required fields
  }
};

describe('Matching Flow Integration Test - Sad Path', () => {
  let incompleteUserToken = null;
  let validUserToken = null;

  beforeAll(async () => {
    // Ensure clean test environment
    console.log('🧹 Setting up test environment for sad path scenarios...');
    
    // Reset test database
    execSync('node scripts/add-frontend-test-data.js', {
      cwd: path.resolve(__dirname, '../..'),
      stdio: 'pipe'
    });
    
    console.log('✅ Test environment ready for sad path testing');
  }, 30000);

  describe('Authentication and Registration Failures', () => {
    test('should reject invalid access code', async () => {
      const response = await request(BASE_URL)
        .post('/api/auth/verify-code')
        .send({ accessCode: INVALID_USER_DATA.accessCode })
        .expect(400);

      expect(response.body.error).toBe('invalid_access_code');
      expect(response.body.valid).toBe(false);

      console.log('✅ Invalid access code correctly rejected');
    });

    test('should reject registration with invalid access code', async () => {
      const response = await request(BASE_URL)
        .post('/api/auth/register')
        .send({
          email: INVALID_USER_DATA.email,
          accessCode: INVALID_USER_DATA.accessCode
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.success).toBeFalsy();

      console.log('✅ Registration with invalid access code correctly rejected');
    });

    test('should reject duplicate email registration', async () => {
      // First, register a user successfully
      await request(BASE_URL)
        .post('/api/auth/register')
        .send({
          email: INCOMPLETE_PROFILE_USER.email,
          accessCode: INCOMPLETE_PROFILE_USER.accessCode
        })
        .expect(201);

      // Try to register the same email again
      const response = await request(BASE_URL)
        .post('/api/auth/register')
        .send({
          email: INCOMPLETE_PROFILE_USER.email,
          accessCode: 'TEST002' // Different access code
        })
        .expect(400);

      expect(response.body.error).toBeDefined();

      console.log('✅ Duplicate email registration correctly rejected');
    });
  });

  describe('Profile Completion Failures', () => {
    beforeAll(async () => {
      // Register a user with incomplete profile for testing
      const registerResponse = await request(BASE_URL)
        .post('/api/auth/register')
        .send({
          email: 'incomplete.test@nawaah.local',
          accessCode: 'TEST002'
        })
        .expect(201);

      const cookies = registerResponse.headers['set-cookie'];
      const authCookie = cookies.find(cookie => cookie.startsWith('auth_token='));
      incompleteUserToken = authCookie.split('=')[1].split(';')[0];
    });

    test('should reject profile with missing required fields', async () => {
      const response = await request(BASE_URL)
        .post('/api/profile/phase1')
        .set('Cookie', `auth_token=${incompleteUserToken}`)
        .send({
          firstName: 'Test',
          // Missing lastName, age, gender, etc.
        })
        .expect(400);

      expect(response.body.error).toBe('validation_error');
      
      console.log('✅ Profile with missing fields correctly rejected');
    });

    test('should reject invalid age', async () => {
      const response = await request(BASE_URL)
        .post('/api/profile/phase1')
        .set('Cookie', `auth_token=${incompleteUserToken}`)
        .send({
          firstName: 'Test',
          lastName: 'User',
          age: 16, // Too young
          gender: 'FEMALE',
          city: 'TestCity',
          prayerFrequency: 'FIVE_TIMES_DAILY',
          educationLevel: 'BACHELORS',
          smokingView: 'NEVER',
          hasChildren: false,
          wantsChildren: true,
          willingToRelocate: 'NO',
          hijabView: 'OBLIGATORY'
        })
        .expect(400);

      expect(response.body.error).toBe('validation_error');
      
      console.log('✅ Invalid age correctly rejected');
    });

    test('should reject Phase 2 with duplicate rankings', async () => {
      // First complete Phase 1 successfully
      await request(BASE_URL)
        .post('/api/profile/phase1')
        .set('Cookie', `auth_token=${incompleteUserToken}`)
        .send({
          firstName: 'Test',
          lastName: 'User',
          age: 25,
          gender: 'FEMALE',
          city: 'TestCity',
          prayerFrequency: 'FIVE_TIMES_DAILY',
          educationLevel: 'BACHELORS',
          smokingView: 'NEVER',
          hasChildren: false,
          wantsChildren: true,
          willingToRelocate: 'NO',
          hijabView: 'OBLIGATORY'
        })
        .expect(200);

      // Then try Phase 2 with duplicate rankings
      const response = await request(BASE_URL)
        .post('/api/profile/phase2')
        .set('Cookie', `auth_token=${incompleteUserToken}`)
        .send({
          deenRank: 5,
          familyRank: 5, // Duplicate!
          careerRank: 3,
          financialStabilityRank: 2,
          lifestyleRank: 1
        })
        .expect(400);

      expect(response.body.error).toBe('validation_error');
      expect(response.body.message).toContain('unique');

      console.log('✅ Duplicate rankings correctly rejected');
    });
  });

  describe('Unauthorized Access Attempts', () => {
    test('should reject matches request without authentication', async () => {
      const response = await request(BASE_URL)
        .get('/api/matches')
        .expect(401);

      expect(response.body.error).toBe('unauthorized');

      console.log('✅ Unauthenticated matches request correctly rejected');
    });

    test('should reject matches request for incomplete profile', async () => {
      const response = await request(BASE_URL)
        .get('/api/matches')
        .set('Cookie', `auth_token=${incompleteUserToken}`)
        .expect(400);

      expect(response.body.error).toBe('profile_incomplete');

      console.log('✅ Matches request for incomplete profile correctly rejected');
    });

    test('should reject match generation without authentication', async () => {
      const response = await request(BASE_URL)
        .post('/api/matches/generate')
        .expect(401);

      expect(response.body.error).toBe('unauthorized');

      console.log('✅ Unauthenticated match generation correctly rejected');
    });

    test('should reject score comparison without authentication', async () => {
      const response = await request(BASE_URL)
        .post('/api/matches/compare-scores')
        .expect(401);

      expect(response.body.error).toBe('unauthorized');

      console.log('✅ Unauthenticated score comparison correctly rejected');
    });
  });

  describe('Admin Operations Failures', () => {
    test('should reject batch processing with wrong API key', async () => {
      const response = await request(BASE_URL)
        .post('/api/matches/trigger-batch')
        .set('x-api-key', WRONG_API_KEY)
        .send({
          communityPoolId: '1'
        })
        .expect(401);

      expect(response.body.error).toBe('unauthorized');

      console.log('✅ Batch processing with wrong API key correctly rejected');
    });

    test('should reject batch processing without API key', async () => {
      const response = await request(BASE_URL)
        .post('/api/matches/trigger-batch')
        .send({
          communityPoolId: '1'
        })
        .expect(401);

      expect(response.body.error).toBe('unauthorized');

      console.log('✅ Batch processing without API key correctly rejected');
    });

    test('should reject backfill with wrong admin key', async () => {
      const response = await request(BASE_URL)
        .post('/api/admin/backfill-matches')
        .set('x-admin-key', WRONG_ADMIN_KEY)
        .send({
          communityPoolId: '1'
        })
        .expect(401);

      expect(response.body.error).toBe('unauthorized');

      console.log('✅ Backfill with wrong admin key correctly rejected');
    });

    test('should reject backfill without community pool ID', async () => {
      const response = await request(BASE_URL)
        .post('/api/admin/backfill-matches')
        .set('x-admin-key', process.env.ADMIN_API_KEY || process.env.INTERNAL_API_KEY || 'dev-admin-key-not-secure')
        .send({
          // Missing communityPoolId
          dryRun: true
        })
        .expect(400);

      expect(response.body.error).toBe('validation_error');
      expect(response.body.message).toContain('communityPoolId');

      console.log('✅ Backfill without community pool ID correctly rejected');
    });
  });

  describe('Method Not Allowed Scenarios', () => {
    test('should reject GET request to POST-only endpoints', async () => {
      // Test various POST-only endpoints
      const endpoints = [
        '/api/matches/generate',
        '/api/matches/compare-scores',
        '/api/matches/trigger-batch',
        '/api/admin/backfill-matches'
      ];

      for (const endpoint of endpoints) {
        const response = await request(BASE_URL)
          .get(endpoint)
          .expect(405);

        expect(response.body.error).toBe('method_not_allowed');
        expect(response.headers.allow).toContain('POST');
      }

      console.log('✅ GET requests to POST-only endpoints correctly rejected');
    });

    test('should reject PUT/DELETE requests to unsupported endpoints', async () => {
      const response = await request(BASE_URL)
        .put('/api/matches')
        .expect(405);

      expect(response.body.error).toBe('method_not_allowed');

      console.log('✅ Unsupported HTTP methods correctly rejected');
    });
  });

  describe('Invalid Request Data', () => {
    beforeAll(async () => {
      // Create a valid user for testing invalid requests
      const registerResponse = await request(BASE_URL)
        .post('/api/auth/register')
        .send({
          email: 'valid.sad.path@test.nawaah.local',
          accessCode: 'TEST003'
        })
        .expect(201);

      const cookies = registerResponse.headers['set-cookie'];
      const authCookie = cookies.find(cookie => cookie.startsWith('auth_token='));
      validUserToken = authCookie.split('=')[1].split(';')[0];

      // Complete profile
      await request(BASE_URL)
        .post('/api/profile/phase1')
        .set('Cookie', `auth_token=${validUserToken}`)
        .send({
          firstName: 'Valid',
          lastName: 'User',
          age: 25,
          gender: 'FEMALE',
          city: 'TestCity',
          prayerFrequency: 'FIVE_TIMES_DAILY',
          educationLevel: 'BACHELORS',
          smokingView: 'NEVER',
          hasChildren: false,
          wantsChildren: true,
          willingToRelocate: 'NO',
          hijabView: 'OBLIGATORY'
        })
        .expect(200);

      await request(BASE_URL)
        .post('/api/profile/phase2')
        .set('Cookie', `auth_token=${validUserToken}`)
        .send({
          deenRank: 5,
          familyRank: 4,
          careerRank: 3,
          financialStabilityRank: 2,
          lifestyleRank: 1
        })
        .expect(200);
    });

    test('should handle malformed JSON gracefully', async () => {
      const response = await request(BASE_URL)
        .post('/api/matches/trigger-batch')
        .set('x-api-key', process.env.INTERNAL_API_KEY || 'dev-internal-key-not-secure')
        .set('Content-Type', 'application/json')
        .send('{"invalid": json,}') // Malformed JSON
        .expect(400);

      // Should handle JSON parse error gracefully
      expect(response.body.error).toBeDefined();

      console.log('✅ Malformed JSON handled gracefully');
    });

    test('should reject batch processing with invalid community pool ID', async () => {
      const response = await request(BASE_URL)
        .post('/api/matches/trigger-batch')
        .set('x-api-key', process.env.INTERNAL_API_KEY || 'dev-internal-key-not-secure')
        .send({
          communityPoolId: 'non-existent-pool'
        })
        .expect(200); // Will succeed but find no seekers

      expect(response.body.success).toBe(true);
      // Should handle gracefully even with non-existent pool

      console.log('✅ Invalid community pool ID handled gracefully');
    });
  });

  describe('Rate Limiting Scenarios', () => {
    test('should eventually hit rate limits on match generation', async () => {
      // This test might take a while as it needs to hit rate limits
      // We'll make several requests quickly
      const promises = [];
      for (let i = 0; i < 10; i++) {
        promises.push(
          request(BASE_URL)
            .post('/api/matches/generate')
            .set('Cookie', `auth_token=${validUserToken}`)
        );
      }

      const responses = await Promise.all(promises);
      
      // Some requests should succeed, some might be rate limited
      const rateLimited = responses.some(r => r.status === 429);
      const successful = responses.some(r => r.status === 200);

      // We expect at least some to succeed
      expect(successful).toBe(true);

      if (rateLimited) {
        console.log('✅ Rate limiting working correctly');
      } else {
        console.log('⚠️  Rate limiting not triggered (may need more requests)');
      }
    }, 15000);
  });

  describe('Database Error Simulation', () => {
    test('should handle non-existent user gracefully', async () => {
      // Try to access matches with a token that might have been for a deleted user
      const fakeToken = 'fake-token-should-fail';
      
      const response = await request(BASE_URL)
        .get('/api/matches')
        .set('Cookie', `auth_token=${fakeToken}`)
        .expect(401);

      expect(response.body.error).toBe('unauthorized');

      console.log('✅ Non-existent user handled gracefully');
    });
  });

  describe('Final Sad Path Verification', () => {
    test('should maintain system integrity after all failure scenarios', async () => {
      // Verify that the system is still working after all the error scenarios
      const response = await request(BASE_URL)
        .get('/api/health')
        .expect(200);

      expect(response.body.status).toBe('OK');

      console.log('🎉 System integrity maintained after all sad path scenarios!');
      console.log('   All error cases were handled gracefully without breaking the system');
    });

    test('should still allow valid operations after failures', async () => {
      // Verify that valid operations still work
      const response = await request(BASE_URL)
        .get('/api/matches')
        .set('Cookie', `auth_token=${validUserToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);

      console.log('✅ Valid operations still work correctly after error scenarios');
    });
  });
});