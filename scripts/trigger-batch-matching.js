#!/usr/bin/env node

/**
 * Script to trigger batch matching for production
 * Usage: node scripts/trigger-batch-matching.js [communityPoolId]
 */

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || process.env.BASE_URL || 'http://localhost:3000';
const ADMIN_API_KEY = process.env.ADMIN_API_KEY || 'dev-admin-key-not-secure';

async function triggerBatchMatching(communityPoolId = '1') {
  console.log('🚀 Triggering batch matching for production');
  console.log(`📍 API URL: ${BASE_URL}`);
  console.log(`🎯 Community Pool ID: ${communityPoolId}`);
  console.log('');

  try {
    const response = await fetch(`${BASE_URL}/api/matches/trigger-batch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${ADMIN_API_KEY}`
      },
      body: JSON.stringify({
        communityPoolId: communityPoolId,
        triggeredBy: 'manual-script',
        force: true
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('❌ Failed to trigger batch matching');
      console.error(`   Status: ${response.status}`);
      console.error(`   Error: ${data.error || 'Unknown error'}`);
      
      if (response.status === 401) {
        console.error('\n⚠️  Authentication failed. Make sure ADMIN_API_KEY is set correctly.');
      }
      
      process.exit(1);
    }

    if (data.success) {
      console.log('✅ Batch matching triggered successfully!');
      console.log('');
      console.log('📊 Results:');
      console.log(`   - Community Pool: ${data.communityPoolId}`);
      console.log(`   - Total Seekers: ${data.seekers}`);
      console.log(`   - Successful: ${data.successful}`);
      console.log(`   - Total Matches Generated: ${data.totalMatches}`);
      console.log(`   - Triggered By: ${data.triggeredBy}`);
      
      if (data.results && data.results.length > 0) {
        console.log('');
        console.log('📝 Individual Results:');
        data.results.forEach((result, index) => {
          console.log(`   ${index + 1}. Seeker ${result.seekerId}: ${result.matches} matches`);
          if (!result.success) {
            console.log(`      ⚠️  ${result.message}`);
          }
        });
      }
    } else {
      console.log('⚠️  Batch matching completed but returned success: false');
      console.log(`   Message: ${data.message || 'Unknown'}`);
    }

  } catch (error) {
    console.error('❌ Error triggering batch matching:', error.message);
    
    if (error.message.includes('fetch')) {
      console.error('\n⚠️  Could not connect to API. Make sure the server is running.');
      console.error(`   Tried to connect to: ${BASE_URL}`);
    }
    
    process.exit(1);
  }
}

// Get community pool ID from command line argument
const communityPoolId = process.argv[2] || '1';

// Run the script
triggerBatchMatching(communityPoolId).catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});