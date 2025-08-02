// Test script for the verify-code Netlify function
const { handler } = require('./netlify/functions/verify-code.js');

// Mock environment variables for testing
process.env.SUPABASE_URL = 'https://nkeemueclpczpbspioib.supabase.co';
process.env.SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5rZWVtdWVjbHBjenBic3Bpb2liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM5Nzg2MzIsImV4cCI6MjA2OTU1NDYzMn0.I-ws4jc1wYs5r3yASgJGz6X01vPvmBoRvoypOeGmOiA';

async function testFunction() {
  console.log('🧪 Testing verify-code Netlify function...\n');

  // Test 1: CORS Preflight Request
  console.log('Test 1: CORS Preflight (OPTIONS request)');
  const optionsEvent = {
    httpMethod: 'OPTIONS',
    headers: {
      'Origin': 'https://nawaah.netlify.app',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'Content-Type'
    },
    body: null
  };

  try {
    const optionsResult = await handler(optionsEvent, {});
    console.log('✅ CORS Preflight Response:', {
      statusCode: optionsResult.statusCode,
      headers: optionsResult.headers
    });
  } catch (error) {
    console.log('❌ CORS Preflight Error:', error.message);
  }

  console.log('\n' + '='.repeat(50) + '\n');

  // Test 2: Invalid Request (Missing accessCode)
  console.log('Test 2: Invalid Request (Missing accessCode)');
  const invalidEvent = {
    httpMethod: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Origin': 'https://nawaah.netlify.app'
    },
    body: JSON.stringify({})
  };

  try {
    const invalidResult = await handler(invalidEvent, {});
    console.log('✅ Invalid Request Response:', {
      statusCode: invalidResult.statusCode,
      body: JSON.parse(invalidResult.body)
    });
  } catch (error) {
    console.log('❌ Invalid Request Error:', error.message);
  }

  console.log('\n' + '='.repeat(50) + '\n');

  // Test 3: Valid Request (with test code)
  console.log('Test 3: Valid Request (with test accessCode)');
  const validEvent = {
    httpMethod: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Origin': 'https://nawaah.netlify.app'
    },
    body: JSON.stringify({ accessCode: 'TEST123' })
  };

  try {
    const validResult = await handler(validEvent, {});
    console.log('✅ Valid Request Response:', {
      statusCode: validResult.statusCode,
      body: JSON.parse(validResult.body)
    });
  } catch (error) {
    console.log('❌ Valid Request Error:', error.message);
  }

  console.log('\n🎉 Function testing completed!');
}

// Run the test
testFunction().catch(console.error);
