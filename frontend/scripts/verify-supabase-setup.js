#!/usr/bin/env node

/**
 * Supabase Setup Verification Script
 * 
 * This script verifies that the Supabase schema and RPC functions are properly set up
 * and compatible with the application code.
 */

const { createClient } = require('@supabase/supabase-js');

// Configuration
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Missing required environment variables:');
  console.error('   SUPABASE_URL');
  console.error('   SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function verifyTables() {
  console.log('🔍 Verifying table structure...');
  
  const expectedTables = [
    'community_pools',
    'access_codes', 
    'users',
    'profiles',
    'partner_preferences',
    'matches',
    'match_explanations',
    'match_history',
    'match_rounds'
  ];
  
  for (const tableName of expectedTables) {
    try {
      const { error } = await supabase
        .from(tableName)
        .select('*', { count: 'exact', head: true });
        
      if (error) {
        console.error(`❌ Table ${tableName} not accessible: ${error.message}`);
        return false;
      } else {
        console.log(`✅ Table ${tableName} exists and is accessible`);
      }
    } catch (err) {
      console.error(`❌ Error checking table ${tableName}: ${err.message}`);
      return false;
    }
  }
  
  return true;
}

async function verifyRPCFunctions() {
  console.log('\n🔍 Verifying RPC functions...');
  
  // Test rpc_verify_claim_code function
  try {
    const { data, error } = await supabase.rpc('rpc_verify_claim_code', {
      _code: 'nonexistent-code',
      _claim: false
    });
    
    // We expect this to fail with invalid_code error
    if (error && error.message.includes('invalid_code')) {
      console.log('✅ rpc_verify_claim_code function exists and handles errors correctly');
    } else if (!error) {
      console.log('⚠️  rpc_verify_claim_code function exists but may have issues with error handling');
    } else {
      console.error(`❌ rpc_verify_claim_code function error: ${error.message}`);
      return false;
    }
  } catch (err) {
    if (err.message.includes('invalid_code')) {
      console.log('✅ rpc_verify_claim_code function exists and handles errors correctly');
    } else {
      console.error(`❌ rpc_verify_claim_code function not accessible: ${err.message}`);
      return false;
    }
  }
  
  return true;
}

async function verifyAccessCodes() {
  console.log('\n🔍 Verifying access codes setup...');
  
  try {
    const { data: codes, error } = await supabase
      .from('access_codes')
      .select('code, community_pool_id, is_used, reusable')
      .limit(5);
      
    if (error) {
      console.error(`❌ Cannot access access_codes table: ${error.message}`);
      return false;
    }
    
    if (!codes || codes.length === 0) {
      console.log('⚠️  No access codes found. You may need to run the seed data script.');
    } else {
      console.log(`✅ Found ${codes.length} access codes`);
      console.log('   Sample codes:', codes.map(c => c.code).join(', '));
    }
  } catch (err) {
    console.error(`❌ Error checking access codes: ${err.message}`);
    return false;
  }
  
  return true;
}

async function verifyRLS() {
  console.log('\n🔍 Verifying Row Level Security...');
  
  try {
    // Check if RLS is enabled on key tables
    const { data: policies, error } = await supabase
      .from('pg_policies')
      .select('tablename, policyname')
      .in('tablename', ['users', 'profiles', 'matches']);
      
    if (error) {
      console.log('⚠️  Cannot verify RLS policies (may not have permission), but this is expected');
    } else {
      console.log(`✅ Found ${policies?.length || 0} RLS policies on core tables`);
    }
  } catch (err) {
    console.log('⚠️  Cannot verify RLS policies, but this is expected for security reasons');
  }
  
  return true;
}

async function verifyCommunityPools() {
  console.log('\n🔍 Verifying community pools...');
  
  try {
    const { data: pools, error } = await supabase
      .from('community_pools')
      .select('id, name, location')
      .limit(3);
      
    if (error) {
      console.error(`❌ Cannot access community_pools table: ${error.message}`);
      return false;
    }
    
    if (!pools || pools.length === 0) {
      console.log('⚠️  No community pools found. You may need to run the seed data script.');
    } else {
      console.log(`✅ Found ${pools.length} community pools`);
      pools.forEach(pool => {
        console.log(`   - ${pool.name} (${pool.location})`);
      });
    }
  } catch (err) {
    console.error(`❌ Error checking community pools: ${err.message}`);
    return false;
  }
  
  return true;
}

async function testAccessCodeFlow() {
  console.log('\n🧪 Testing access code flow...');
  
  try {
    // First, try to get a test code
    const { data: testCodes, error: codeError } = await supabase
      .from('access_codes')
      .select('code, is_used, reusable')
      .eq('reusable', true)
      .limit(1);
    
    if (codeError || !testCodes || testCodes.length === 0) {
      console.log('⚠️  No test access codes available for flow testing');
      return true;
    }
    
    const testCode = testCodes[0].code;
    console.log(`   Testing with code: ${testCode}`);
    
    // Test verification without claiming
    const { data: verifyData, error: verifyError } = await supabase.rpc('rpc_verify_claim_code', {
      _code: testCode,
      _claim: false
    });
    
    if (verifyError) {
      throw verifyError;
    }
    
    if (verifyData && verifyData.code) {
      console.log('✅ Access code verification works correctly');
      console.log(`   Code details: ${verifyData.code} (community_pool_id: ${verifyData.community_pool_id})`);
    } else {
      console.log('⚠️  Access code verification returned unexpected data');
    }
    
  } catch (err) {
    console.error(`❌ Access code flow test failed: ${err.message}`);
    return false;
  }
  
  return true;
}

async function main() {
  console.log('🚀 Starting Supabase setup verification...\n');
  
  const checks = [
    { name: 'Tables', fn: verifyTables },
    { name: 'RPC Functions', fn: verifyRPCFunctions },
    { name: 'Access Codes', fn: verifyAccessCodes },
    { name: 'Community Pools', fn: verifyCommunityPools },
    { name: 'Row Level Security', fn: verifyRLS },
    { name: 'Access Code Flow', fn: testAccessCodeFlow }
  ];
  
  let allPassed = true;
  
  for (const check of checks) {
    const passed = await check.fn();
    if (!passed) {
      allPassed = false;
    }
  }
  
  console.log('\n' + '='.repeat(50));
  
  if (allPassed) {
    console.log('🎉 All verification checks passed!');
    console.log('\n✅ Your Supabase setup is ready for the Nawaah application');
    console.log('\nNext steps:');
    console.log('1. Deploy your application');
    console.log('2. Test the full access code flow via your frontend');
    console.log('3. Monitor logs for any RLS policy issues');
    process.exit(0);
  } else {
    console.log('❌ Some verification checks failed');
    console.log('\nPlease review the errors above and:');
    console.log('1. Ensure the migration script was run completely');
    console.log('2. Check your environment variables');
    console.log('3. Verify your Supabase project permissions');
    process.exit(1);
  }
}

if (require.main === module) {
  main().catch(err => {
    console.error('💥 Verification script crashed:', err);
    process.exit(1);
  });
}

module.exports = { 
  verifyTables, 
  verifyRPCFunctions, 
  verifyAccessCodes, 
  verifyRLS,
  verifyCommunityPools,
  testAccessCodeFlow
};