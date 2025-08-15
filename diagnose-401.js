// Comprehensive test to diagnose database connection issues
const { createClient } = require('@supabase/supabase-js');

async function diagnoseIssue() {
  console.log('🔍 Diagnosing database connection issues...\n');

  // Use environment variables or placeholders - NEVER hardcode credentials
  const supabaseUrl = process.env.SUPABASE_URL || 'your-supabase-url-here';
  const supabaseKey = process.env.SUPABASE_ANON_KEY || 'your-anon-key-here';

  if (supabaseUrl === 'your-supabase-url-here') {
    console.log('❌ Please set SUPABASE_URL environment variable');
    console.log('❌ Please set SUPABASE_ANON_KEY environment variable');
    console.log('\nTo test with real credentials, run:');
    console.log('SUPABASE_URL=your-url SUPABASE_ANON_KEY=your-key node diagnose-401.js');
    return;
  }

  // Test 1: Basic Supabase connection
  console.log('1. Testing basic Supabase connection...');
  try {
    const supabase = createClient(supabaseUrl, supabaseKey);
    const { data, error } = await supabase.from('access_codes').select('count').single();
    console.log('✅ Connection result:', { data, error: error?.message });
  } catch (error) {
    console.log('❌ Connection failed:', error.message);
  }

  // Test 2: Test with auth disabled
  console.log('\n2. Testing with auth disabled...');
  try {
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data, error } = await supabase.from('access_codes').select('*').limit(1);
    console.log('✅ Auth disabled test:', { data, error: error?.message });
  } catch (error) {
    console.log('❌ Auth disabled failed:', error.message);
  }

  // Test 3: Check if we need service role key
  console.log('\n3. The issue is likely RLS (Row Level Security)');
  console.log('Supabase requires either:');
  console.log('  a) Service Role Key (bypasses RLS)');
  console.log('  b) RLS policies configured for anonymous access');
  console.log('  c) Authentication for the anon key');

  console.log('\n💡 SOLUTION: Your Netlify function needs the SERVICE ROLE key, not the anon key');
  console.log('In your Supabase dashboard, go to Settings > API and copy the "service_role" key');
}

diagnoseIssue().catch(console.error);

/*
# This file has been moved to scripts/diagnose-401.js
# Please use the organized script from the scripts directory
*/
