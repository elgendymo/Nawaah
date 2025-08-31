/**
 * Integration Test: Matching Flow Happy Path
 * 
 * This test verifies the complete matching flow from user registration 
 * to receiving matches, including automatic triggers and score updates.
 * 
 * Happy Path Scenario:
 * 1. Female seeker completes profile → gets automatic matches
 * 2. Male candidate completes profile → existing seekers get updated matches
 * 3. Score comparison works correctly
 * 4. Manual match generation works
 * 5. Batch processing works
 */

const request = require('supertest');
const { execSync } = require('child_process');
const path = require('path');

// Test configuration
const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3002';
const API_KEY = process.env.INTERNAL_API_KEY || 'dev-internal-key-not-secure';
const ADMIN_KEY = process.env.ADMIN_API_KEY || process.env.INTERNAL_API_KEY || 'dev-admin-key-not-secure';

// Test data - designed for high compatibility
const FEMALE_SEEKER = {
  email: 'happy.seeker@test.nawaah.local',
  accessCode: 'TEST001',
  profile: {
    // Phase 1
    firstName: 'Aisha',
    lastName: 'Rahman',
    age: 26,
    gender: 'FEMALE',
    city: 'Amsterdam',
    bio: 'Looking for a practicing Muslim partner',
    willingToRelocate: 'WITHIN_COUNTRY',
    prayerFrequency: 'FIVE_TIMES_DAILY',
    hijabView: 'OBLIGATORY',
    educationLevel: 'MASTERS',
    smokingView: 'NEVER',
    hasChildren: false,
    wantsChildren: true,
    // Phase 2 - Value rankings (1-5, all unique)
    deenRank: 5,        // Most important
    familyRank: 4,
    careerRank: 3,
    financialStabilityRank: 2,
    lifestyleRank: 1    // Least important
  }
};

const MALE_CANDIDATE_HIGH_COMPAT = {
  email: 'happy.candidate1@test.nawaah.local',
  accessCode: 'TEST002',
  profile: {
    firstName: 'Omar',
    lastName: 'Hassan',
    age: 28,
    gender: 'MALE',
    city: 'Amsterdam',       // Same city
    bio: 'Practicing Muslim seeking life partner',
    willingToRelocate: 'WITHIN_COUNTRY',
    prayerFrequency: 'FIVE_TIMES_DAILY', // Same level
    hijabView: 'OBLIGATORY',             // Compatible
    educationLevel: 'MASTERS',           // Same level
    smokingView: 'NEVER',                // Same preference
    hasChildren: false,                   // Same status
    wantsChildren: true,                 // Same desire
    // Similar value rankings
    deenRank: 5,
    familyRank: 4,
    careerRank: 2,
    financialStabilityRank: 3,
    lifestyleRank: 1
  }
};

const MALE_CANDIDATE_MEDIUM_COMPAT = {
  email: 'happy.candidate2@test.nawaah.local',
  accessCode: 'TEST003',
  profile: {
    firstName: 'Yusuf',
    lastName: 'Ali',
    age: 32,
    gender: 'MALE',
    city: 'Rotterdam',           // Different city
    bio: 'Engineer looking for compatible partner',
    willingToRelocate: 'YES',    // Willing to relocate
    prayerFrequency: 'REGULARLY', // Lower level
    hijabView: 'RECOMMENDED',     // Less strict
    educationLevel: 'BACHELORS',  // Lower education
    smokingView: 'NEVER',         // Same preference
    hasChildren: false,
    wantsChildren: true,
    // Different value rankings
    deenRank: 3,
    familyRank: 5,
    careerRank: 4,
    financialStabilityRank: 2,
    lifestyleRank: 1
  }
};

describe('Matching Flow Integration Test - Happy Path', () => {
  let femaleToken = null;
  let femaleUserId = null;

  beforeAll(async () => {
    // Ensure clean test environment
    console.log('🧹 Setting up clean test environment...');
    
    // Reset test database with fresh test data
    execSync('node scripts/add-frontend-test-data.js', {
      cwd: path.resolve(__dirname, '../..'),
      stdio: 'pipe'
    });
    
    console.log('✅ Test environment ready');
  }, 30000);

  describe('Step 1: Female Seeker Registration and Profile Completion', () => {
    test('should register female seeker successfully', async () => {
      // Verify access code
      const codeResponse = await request(BASE_URL)
        .post('/api/auth/verify-code')
        .send({ accessCode: FEMALE_SEEKER.accessCode })
        .expect(200);

      expect(codeResponse.body.valid).toBe(true);
      expect(codeResponse.body.communityPool).toBeDefined();

      // Register user
      const registerResponse = await request(BASE_URL)
        .post('/api/auth/register')
        .send({
          email: FEMALE_SEEKER.email,
          accessCode: FEMALE_SEEKER.accessCode
        })
        .expect(201);

      expect(registerResponse.body.success).toBe(true);
      expect(registerResponse.body.user).toBeDefined();

      // Extract token from Set-Cookie header
      const cookies = registerResponse.headers['set-cookie'];
      const authCookie = cookies.find(cookie => cookie.startsWith('auth_token='));
      expect(authCookie).toBeDefined();
      
      femaleToken = authCookie.split('=')[1].split(';')[0];
      femaleUserId = registerResponse.body.user.id;

      console.log('✅ Female seeker registered successfully');
    });

    test('should complete Phase 1 profile', async () => {
      const phase1Data = { ...FEMALE_SEEKER.profile };
      delete phase1Data.deenRank;
      delete phase1Data.familyRank;
      delete phase1Data.careerRank;
      delete phase1Data.financialStabilityRank;
      delete phase1Data.lifestyleRank;

      const response = await request(BASE_URL)
        .post('/api/profile/phase1')
        .set('Cookie', `auth_token=${femaleToken}`)
        .send(phase1Data)
        .expect(200);

      expect(response.body.message).toBeDefined();
      expect(response.body.profile).toBeDefined();
      expect(response.body.profile.isComplete).toBe(false);

      console.log('✅ Phase 1 profile completed');
    });

    test('should complete Phase 2 profile and trigger automatic matching', async () => {
      const phase2Data = {
        deenRank: FEMALE_SEEKER.profile.deenRank,
        familyRank: FEMALE_SEEKER.profile.familyRank,
        careerRank: FEMALE_SEEKER.profile.careerRank,
        financialStabilityRank: FEMALE_SEEKER.profile.financialStabilityRank,
        lifestyleRank: FEMALE_SEEKER.profile.lifestyleRank
      };

      const response = await request(BASE_URL)
        .post('/api/profile/phase2')
        .set('Cookie', `auth_token=${femaleToken}`)
        .send(phase2Data)
        .expect(200);

      expect(response.body.message).toBeDefined();
      expect(response.body.profile.isComplete).toBe(true);

      console.log('✅ Phase 2 profile completed - automatic matching should be triggered');

      // Wait a moment for automatic matching to process
      await new Promise(resolve => setTimeout(resolve, 2000));
    });

    test('should have no matches initially (no male candidates)', async () => {
      const response = await request(BASE_URL)
        .get('/api/matches')
        .set('Cookie', `auth_token=${femaleToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.matches).toEqual([]);

      console.log('✅ No matches initially (expected - no male candidates yet)');
    });
  });

  describe('Step 2: High Compatibility Male Candidate Joins', () => {
    test('should register and complete high compatibility male candidate', async () => {
      // Register the high compatibility male candidate
      const codeResponse = await request(BASE_URL)
        .post('/api/auth/verify-code')
        .send({ accessCode: MALE_CANDIDATE_HIGH_COMPAT.accessCode })
        .expect(200);

      expect(codeResponse.body.valid).toBe(true);

      const registerResponse = await request(BASE_URL)
        .post('/api/auth/register')
        .send({
          email: MALE_CANDIDATE_HIGH_COMPAT.email,
          accessCode: MALE_CANDIDATE_HIGH_COMPAT.accessCode
        })
        .expect(201);

      expect(registerResponse.body.success).toBe(true);

      const cookies = registerResponse.headers['set-cookie'];
      const authCookie = cookies.find(cookie => cookie.startsWith('auth_token='));
      const maleToken = authCookie.split('=')[1].split(';')[0];

      // Complete Phase 1
      const phase1Data = { ...MALE_CANDIDATE_HIGH_COMPAT.profile };
      delete phase1Data.deenRank;
      delete phase1Data.familyRank;
      delete phase1Data.careerRank;
      delete phase1Data.financialStabilityRank;
      delete phase1Data.lifestyleRank;

      await request(BASE_URL)
        .post('/api/profile/phase1')
        .set('Cookie', `auth_token=${maleToken}`)
        .send(phase1Data)
        .expect(200);

      // Complete Phase 2 (should trigger match regeneration for female seeker)
      const phase2Data = {
        deenRank: MALE_CANDIDATE_HIGH_COMPAT.profile.deenRank,
        familyRank: MALE_CANDIDATE_HIGH_COMPAT.profile.familyRank,
        careerRank: MALE_CANDIDATE_HIGH_COMPAT.profile.careerRank,
        financialStabilityRank: MALE_CANDIDATE_HIGH_COMPAT.profile.financialStabilityRank,
        lifestyleRank: MALE_CANDIDATE_HIGH_COMPAT.profile.lifestyleRank
      };

      await request(BASE_URL)
        .post('/api/profile/phase2')
        .set('Cookie', `auth_token=${maleToken}`)
        .send(phase2Data)
        .expect(200);

      console.log('✅ High compatibility male candidate registered and completed');

      // Wait for automatic match regeneration
      await new Promise(resolve => setTimeout(resolve, 2000));
    });

    test('should now have matches for female seeker', async () => {
      const response = await request(BASE_URL)
        .get('/api/matches')
        .set('Cookie', `auth_token=${femaleToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.matches).toBeDefined();
      expect(response.body.matches.length).toBeGreaterThan(0);

      // Should have high compatibility with the first male candidate
      const firstMatch = response.body.matches[0];
      expect(firstMatch.compatibilityScore).toBeGreaterThan(85); // High compatibility expected
      expect(firstMatch.reasons).toBeDefined();
      expect(firstMatch.reasons.length).toBeGreaterThan(0);

      console.log(`✅ Female seeker now has ${response.body.matches.length} matches`);
      console.log(`   Top match: ${firstMatch.compatibilityScore}% compatibility`);
    });
  });

  describe('Step 3: Medium Compatibility Male Candidate Joins', () => {
    test('should register and complete medium compatibility male candidate', async () => {
      const codeResponse = await request(BASE_URL)
        .post('/api/auth/verify-code')
        .send({ accessCode: MALE_CANDIDATE_MEDIUM_COMPAT.accessCode })
        .expect(200);

      const registerResponse = await request(BASE_URL)
        .post('/api/auth/register')
        .send({
          email: MALE_CANDIDATE_MEDIUM_COMPAT.email,
          accessCode: MALE_CANDIDATE_MEDIUM_COMPAT.accessCode
        })
        .expect(201);

      const cookies = registerResponse.headers['set-cookie'];
      const authCookie = cookies.find(cookie => cookie.startsWith('auth_token='));
      const maleToken2 = authCookie.split('=')[1].split(';')[0];

      // Complete profiles
      const phase1Data = { ...MALE_CANDIDATE_MEDIUM_COMPAT.profile };
      delete phase1Data.deenRank;
      delete phase1Data.familyRank;
      delete phase1Data.careerRank;
      delete phase1Data.financialStabilityRank;
      delete phase1Data.lifestyleRank;

      await request(BASE_URL)
        .post('/api/profile/phase1')
        .set('Cookie', `auth_token=${maleToken2}`)
        .send(phase1Data)
        .expect(200);

      const phase2Data = {
        deenRank: MALE_CANDIDATE_MEDIUM_COMPAT.profile.deenRank,
        familyRank: MALE_CANDIDATE_MEDIUM_COMPAT.profile.familyRank,
        careerRank: MALE_CANDIDATE_MEDIUM_COMPAT.profile.careerRank,
        financialStabilityRank: MALE_CANDIDATE_MEDIUM_COMPAT.profile.financialStabilityRank,
        lifestyleRank: MALE_CANDIDATE_MEDIUM_COMPAT.profile.lifestyleRank
      };

      await request(BASE_URL)
        .post('/api/profile/phase2')
        .set('Cookie', `auth_token=${maleToken2}`)
        .send(phase2Data)
        .expect(200);

      console.log('✅ Medium compatibility male candidate registered and completed');
      await new Promise(resolve => setTimeout(resolve, 2000));
    });

    test('should now have multiple matches with correct scoring', async () => {
      const response = await request(BASE_URL)
        .get('/api/matches')
        .set('Cookie', `auth_token=${femaleToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.matches.length).toBeGreaterThanOrEqual(2);

      // Matches should be sorted by compatibility score (highest first)
      const matches = response.body.matches;
      for (let i = 1; i < matches.length; i++) {
        expect(matches[i-1].compatibilityScore).toBeGreaterThanOrEqualTo(matches[i].compatibilityScore);
      }

      // All matches should be above the threshold (70%)
      matches.forEach(match => {
        expect(match.compatibilityScore).toBeGreaterThanOrEqualTo(70);
      });

      console.log(`✅ Female seeker now has ${matches.length} matches`);
      console.log('   Match scores:', matches.map(m => `${m.compatibilityScore}%`).join(', '));
    });
  });

  describe('Step 4: Score Comparison System', () => {
    test('should compare and update match scores', async () => {
      const response = await request(BASE_URL)
        .post('/api/matches/compare-scores')
        .set('Cookie', `auth_token=${femaleToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.totalComparisons).toBeGreaterThanOrEqualTo(0);
      expect(response.body.hasSignificantUpdates).toBeDefined();

      console.log(`✅ Score comparison completed`);
      console.log(`   Comparisons: ${response.body.totalComparisons}`);
      console.log(`   Updates: ${response.body.updatedMatches}`);
    });
  });

  describe('Step 5: Manual Match Generation', () => {
    test('should generate new match round manually', async () => {
      const response = await request(BASE_URL)
        .post('/api/matches/generate')
        .set('Cookie', `auth_token=${femaleToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.matchRound).toBeDefined();
      expect(response.body.generatedAt).toBeDefined();

      console.log(`✅ Manual match generation completed`);
      console.log(`   Match round: ${response.body.matchRound}`);
    });
  });

  describe('Step 6: Batch Processing', () => {
    test('should process batch matches for community pool', async () => {
      const response = await request(BASE_URL)
        .post('/api/matches/trigger-batch')
        .set('x-api-key', API_KEY)
        .send({
          communityPoolId: '1',
          matchRound: Math.floor(Date.now() / 1000)
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.communityPoolId).toBe('1');
      expect(response.body.processedAt).toBeDefined();

      console.log('✅ Batch processing completed');
    });
  });

  describe('Step 7: Admin Backfill', () => {
    test('should perform dry run backfill', async () => {
      const response = await request(BASE_URL)
        .post('/api/admin/backfill-matches')
        .set('x-admin-key', ADMIN_KEY)
        .send({
          communityPoolId: '1',
          dryRun: true
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.results.dryRun).toBe(true);
      expect(response.body.results.targetSeekers).toBeGreaterThan(0);

      console.log(`✅ Dry run backfill completed`);
      console.log(`   Target seekers: ${response.body.results.targetSeekers}`);
      console.log(`   Potential matches: ${response.body.results.totalMatches}`);
    });

    test('should perform actual backfill', async () => {
      const response = await request(BASE_URL)
        .post('/api/admin/backfill-matches')
        .set('x-admin-key', ADMIN_KEY)
        .send({
          communityPoolId: '1',
          dryRun: false,
          matchRound: Math.floor(Date.now() / 1000)
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.results.dryRun).toBe(false);
      expect(response.body.results.processedSeekers).toBeGreaterThan(0);

      console.log(`✅ Actual backfill completed`);
      console.log(`   Processed seekers: ${response.body.results.processedSeekers}`);
    });
  });

  describe('Step 8: Final Verification', () => {
    test('should have complete matching flow working end-to-end', async () => {
      // Final check - female seeker should still have quality matches
      const response = await request(BASE_URL)
        .get('/api/matches')
        .set('Cookie', `auth_token=${femaleToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.matches.length).toBeGreaterThan(0);

      const topMatch = response.body.matches[0];
      expect(topMatch.compatibilityScore).toBeGreaterThan(70);
      expect(topMatch.reasons.length).toBeGreaterThan(0);

      console.log('🎉 Complete matching flow verified successfully!');
      console.log(`   Final match count: ${response.body.matches.length}`);
      console.log(`   Top compatibility: ${topMatch.compatibilityScore}%`);
      console.log(`   Top reasons: ${topMatch.reasons.map(r => r.note).slice(0, 2).join(', ')}`);
    });
  });
});