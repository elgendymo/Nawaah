// Test script to check database schema and access codes
const { createClient } = require('@supabase/supabase-js');

// Environment variables
const supabaseUrl = 'https://nkeemueclpczpbspioib.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5rZWVtdWVjbHBjenBic3Bpb2liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM5Nzg2MzIsImV4cCI6MjA2OTU1NDYzMn0.I-ws4jc1wYs5r3yASgJGz6X01vPvmBoRvoypOeGmOiA';

async function checkDatabase() {
  console.log('🔍 Checking database schema and data...\n');

  const supabase = createClient(supabaseUrl, supabaseKey);

  // Check what tables exist
  console.log('1. Checking available tables...');
  try {
    const { data: tables, error } = await supabase
      .from('information_schema.tables')
      .select('table_name')
      .eq('table_schema', 'public');

    if (error) {
      console.log('Tables query error:', error);
    } else {
      console.log('Available tables:', tables?.map(t => t.table_name));
    }
  } catch (error) {
    console.log('Error checking tables:', error.message);
  }

  console.log('\n2. Trying different table name variations...');

  // Try different table name possibilities
  const tableVariations = [
    'AccessCode',
    'access_codes',
    'AccessCodes',
    'access_code',
    'accesscodes'
  ];

  for (const tableName of tableVariations) {
    try {
      console.log(`Trying table: "${tableName}"`);
      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .limit(3);

      if (error) {
        console.log(`  ❌ Error: ${error.message}`);
      } else {
        console.log(`  ✅ Success! Found ${data?.length || 0} records`);
        if (data && data.length > 0) {
          console.log(`  📝 Sample record:`, data[0]);
        }
      }
    } catch (error) {
      console.log(`  ❌ Exception: ${error.message}`);
    }
  }

  console.log('\n3. Checking for community pools...');

  const poolVariations = [
    'CommunityPool',
    'community_pools',
    'CommunityPools',
    'community_pool',
    'communitypools'
  ];

  for (const tableName of poolVariations) {
    try {
      console.log(`Trying table: "${tableName}"`);
      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .limit(3);

      if (error) {
        console.log(`  ❌ Error: ${error.message}`);
      } else {
        console.log(`  ✅ Success! Found ${data?.length || 0} records`);
        if (data && data.length > 0) {
          console.log(`  📝 Sample record:`, data[0]);
        }
      }
    } catch (error) {
      console.log(`  ❌ Exception: ${error.message}`);
    }
  }
}

checkDatabase().catch(console.error);
