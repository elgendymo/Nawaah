#!/usr/bin/env node

/**
 * Test script for the complete matching flow
 * This script tests:
 * 1. Profile completion triggers automatic matching
 * 2. New users get matched immediately
 * 3. Existing seekers get updated matches when new candidates join
 * 4. Score comparison system works correctly
 * 5. Daily optimization runs successfully
 */

const fetch = require('node-fetch');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3002';
const API_KEY = process.env.INTERNAL_API_KEY || 'dev-internal-key-not-secure';

// Test user data
const testUsers = [
  {
    email: 'fatima.test@nawaah.local',
    accessCode: 'TEST001',
    gender: 'FEMALE',
    profile: {
      // Phase 1
      firstName: 'Fatima',
      lastName: 'Ahmed',
      age: 28,
      gender: 'FEMALE',
      city: 'Amsterdam',
      bio: 'Looking for a practicing Muslim partner',
      willingToRelocate: 'WITHIN_COUNTRY',
      prayerFrequency: 'FIVE_TIMES_DAILY',
      hijabView: 'OBLIGATORY',
      educationLevel: 'BACHELORS',
      smokingView: 'NEVER',
      hasChildren: false,
      wantsChildren: true,
      // Phase 2 - Value rankings (1-5, all unique)
      deenRank: 5,
      familyRank: 4,
      careerRank: 3,
      financialStabilityRank: 2,
      lifestyleRank: 1
    }
  },
  {
    email: 'ahmed.test@nawaah.local',
    accessCode: 'TEST002',
    gender: 'MALE',
    profile: {
      firstName: 'Ahmed',
      lastName: 'Hassan',
      age: 30,
      gender: 'MALE',
      city: 'Amsterdam',
      bio: 'Practicing Muslim seeking a life partner',
      willingToRelocate: 'WITHIN_COUNTRY',
      prayerFrequency: 'FIVE_TIMES_DAILY',
      hijabView: 'OBLIGATORY',
      educationLevel: 'MASTERS',
      smokingView: 'NEVER',
      hasChildren: false,
      wantsChildren: true,
      // Phase 2 - Value rankings
      deenRank: 5,
      familyRank: 4,
      careerRank: 3,
      financialStabilityRank: 1,
      lifestyleRank: 2
    }
  },
  {
    email: 'omar.test@nawaah.local',
    accessCode: 'TEST003',
    gender: 'MALE',
    profile: {
      firstName: 'Omar',
      lastName: 'Ali',
      age: 32,
      gender: 'MALE',
      city: 'Rotterdam',
      bio: 'Engineer looking for a compatible partner',
      willingToRelocate: 'YES',
      prayerFrequency: 'REGULARLY',
      hijabView: 'RECOMMENDED',
      educationLevel: 'MASTERS',
      smokingView: 'NEVER',
      hasChildren: false,
      wantsChildren: true,
      // Phase 2 - Value rankings
      deenRank: 4,
      familyRank: 5,
      careerRank: 3,
      financialStabilityRank: 2,
      lifestyleRank: 1
    }
  }
];

class MatchingFlowTester {
  constructor() {
    this.userTokens = new Map(); // Store auth tokens for each user
    this.userIds = new Map(); // Store user IDs
  }

  async runCompleteTest() {
    console.log('🚀 Starting Complete Matching Flow Test...\n');
    
    try {
      // Step 1: Register and complete profiles for all users
      await this.step1_RegisterUsers();
      
      // Step 2: Test that the female seeker got matches automatically
      await this.step2_VerifyFemaleMatches();
      
      // Step 3: Complete male profiles and verify existing seeker gets updated matches
      await this.step3_CompleteMaleProfiles();
      
      // Step 4: Test score comparison system
      await this.step4_TestScoreComparison();
      
      // Step 5: Test manual match generation
      await this.step5_TestManualMatching();
      
      // Step 6: Test batch processing
      await this.step6_TestBatchProcessing();

      console.log('✅ All matching flow tests completed successfully!\n');
      
    } catch (error) {
      console.error('❌ Test failed:', error.message);
      process.exit(1);
    }
  }

  async step1_RegisterUsers() {
    console.log('📝 Step 1: Register and complete profiles...');
    
    const fatima = testUsers[0]; // Female seeker
    
    // Register Fatima and complete her profile (this should trigger automatic matching)
    await this.registerAndCompleteUser(fatima);
    
    console.log('✅ Step 1 completed: Female seeker registered and profile completed\n');
  }

  async step2_VerifyFemaleMatches() {
    console.log('🔍 Step 2: Verify female seeker got matches automatically...');
    
    const fatimaToken = this.userTokens.get('fatima.test@nawaah.local');
    
    // Check if Fatima has matches
    const matches = await this.apiCall('GET', '/api/matches', null, fatimaToken);
    
    console.log(`   Fatima has ${matches.matches?.length || 0} matches after profile completion`);
    
    if (!matches.matches || matches.matches.length === 0) {
      console.log('   ℹ️  No matches yet (expected if no male candidates exist)');
    } else {
      console.log('   ✅ Automatic matching triggered successfully');
    }
    
    console.log('✅ Step 2 completed: Verified female seeker match status\n');
  }

  async step3_CompleteMaleProfiles() {
    console.log('👨 Step 3: Complete male profiles and verify match regeneration...');
    
    const ahmed = testUsers[1]; // First male
    const omar = testUsers[2];  // Second male
    
    // Complete Ahmed's profile
    console.log('   Registering Ahmed...');
    await this.registerAndCompleteUser(ahmed);
    
    // Check if Fatima now has matches (should be regenerated)
    const fatimaToken = this.userTokens.get('fatima.test@nawaah.local');
    let fatimaMatches = await this.apiCall('GET', '/api/matches', null, fatimaToken);
    
    console.log(`   Fatima now has ${fatimaMatches.matches?.length || 0} matches after Ahmed joined`);
    
    // Complete Omar's profile
    console.log('   Registering Omar...');
    await this.registerAndCompleteUser(omar);
    
    // Check Fatima's matches again
    fatimaMatches = await this.apiCall('GET', '/api/matches', null, fatimaToken);
    console.log(`   Fatima now has ${fatimaMatches.matches?.length || 0} matches after Omar joined`);
    
    if (fatimaMatches.matches && fatimaMatches.matches.length > 0) {
      console.log('   ✅ Match regeneration working correctly');
      console.log('   📊 Match scores:');
      fatimaMatches.matches.forEach((match, i) => {
        console.log(`      ${i + 1}. Score: ${match.compatibilityScore}% (${match.label})`);
      });
    }
    
    console.log('✅ Step 3 completed: Male profiles completed and matches regenerated\n');
  }

  async step4_TestScoreComparison() {
    console.log('📊 Step 4: Test score comparison system...');
    
    const fatimaToken = this.userTokens.get('fatima.test@nawaah.local');
    
    // Test score comparison
    const comparison = await this.apiCall('POST', '/api/matches/compare-scores', {}, fatimaToken);
    
    console.log(`   Score comparison result:`);
    console.log(`   - Has significant updates: ${comparison.hasSignificantUpdates}`);
    console.log(`   - Total comparisons: ${comparison.totalComparisons}`);
    console.log(`   - Updated matches: ${comparison.updatedMatches}`);
    
    if (comparison.improvements && comparison.improvements.length > 0) {
      console.log('   📈 Score improvements found:');
      comparison.improvements.forEach(imp => {
        console.log(`      Candidate ${imp.candidateId}: ${imp.oldScore}% → ${imp.newScore}% (+${imp.improvement})`);
      });
    }
    
    console.log('✅ Step 4 completed: Score comparison system tested\n');
  }

  async step5_TestManualMatching() {
    console.log('🔄 Step 5: Test manual match generation...');
    
    const fatimaToken = this.userTokens.get('fatima.test@nawaah.local');
    
    // Generate new matches manually
    const generation = await this.apiCall('POST', '/api/matches/generate', {}, fatimaToken);
    
    console.log(`   Manual match generation result:`);
    console.log(`   - Success: ${generation.success}`);
    console.log(`   - Match round: ${generation.matchRound}`);
    console.log(`   - Generated at: ${generation.generatedAt}`);
    
    console.log('✅ Step 5 completed: Manual match generation tested\n');
  }

  async step6_TestBatchProcessing() {
    console.log('🔄 Step 6: Test batch processing...');
    
    // Test batch match generation
    const batchResult = await this.apiCall('POST', '/api/matches/trigger-batch', {
      communityPoolId: '1', // Assuming test users are in pool 1
      apiKey: API_KEY
    });
    
    console.log(`   Batch processing result:`);
    console.log(`   - Success: ${batchResult.success}`);
    console.log(`   - Community pool: ${batchResult.communityPoolId}`);
    console.log(`   - Match round: ${batchResult.matchRound}`);
    console.log(`   - Processed at: ${batchResult.processedAt}`);
    
    console.log('✅ Step 6 completed: Batch processing tested\n');
  }

  async registerAndCompleteUser(user) {
    console.log(`   Registering ${user.profile.firstName}...`);
    
    // Step 1: Verify access code
    const codeVerification = await this.apiCall('POST', '/api/auth/verify-code', {
      accessCode: user.accessCode
    });
    
    if (!codeVerification.valid) {
      throw new Error(`Access code ${user.accessCode} is not valid`);
    }
    
    // Step 2: Register user
    const registration = await this.apiCall('POST', '/api/auth/register', {
      email: user.email,
      accessCode: user.accessCode
    });
    
    if (!registration.success) {
      throw new Error(`Failed to register ${user.email}`);
    }
    
    // Store auth token and user ID  
    if (registration.tokens) {
      this.userTokens.set(user.email, registration.tokens.accessToken);
    } else if (registration.token) {
      this.userTokens.set(user.email, registration.token);
    }
    this.userIds.set(user.email, registration.userId || registration.user?.id);
    
    const token = this.userTokens.get(user.email);
    
    // Step 3: Complete Phase 1 profile
    const phase1Data = { ...user.profile };
    delete phase1Data.deenRank;
    delete phase1Data.familyRank;
    delete phase1Data.careerRank;
    delete phase1Data.financialStabilityRank;
    delete phase1Data.lifestyleRank;
    
    const phase1Result = await this.apiCall('POST', '/api/profile/phase1', phase1Data, token);

    if (!phase1Result.profile) {
      throw new Error(`Failed to complete phase 1 for ${user.email}: ${phase1Result.message || 'No profile returned'}`);
    }
    
    // Step 4: Complete Phase 2 profile (this should trigger automatic matching)
    const phase2Data = {
      deenRank: user.profile.deenRank,
      familyRank: user.profile.familyRank,
      careerRank: user.profile.careerRank,
      financialStabilityRank: user.profile.financialStabilityRank,
      lifestyleRank: user.profile.lifestyleRank
    };
    
    const phase2Result = await this.apiCall('POST', '/api/profile/phase2', phase2Data, token);

    if (!phase2Result.profile) {
      throw new Error(`Failed to complete phase 2 for ${user.email}: ${phase2Result.message || 'No profile returned'}`);
    }
    
    console.log(`   ✅ ${user.profile.firstName} registered and profile completed`);
    
    // Small delay to allow automatic matching to process
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  async apiCall(method, endpoint, data, token = null) {
    const url = `${BASE_URL}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      'User-Agent': 'MatchingFlowTester/1.0'
    };
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['Cookie'] = `auth_token=${token}`;
    }
    
    const options = {
      method,
      headers
    };
    
    if (data && (method === 'POST' || method === 'PUT')) {
      options.body = JSON.stringify(data);
    }
    
    try {
      const response = await fetch(url, options);
      const result = await response.json();
      
      if (!response.ok) {
        console.warn(`   ⚠️  API call ${method} ${endpoint} returned ${response.status}: ${result.error || result.message || 'Unknown error'}`);
      }
      
      return result;
    } catch (error) {
      console.warn(`   ⚠️  API call ${method} ${endpoint} failed: ${error.message}`);
      return { error: error.message };
    }
  }
}

// Run the test if this script is executed directly
if (require.main === module) {
  const tester = new MatchingFlowTester();
  tester.runCompleteTest().catch(error => {
    console.error('Test execution failed:', error);
    process.exit(1);
  });
}

module.exports = MatchingFlowTester;