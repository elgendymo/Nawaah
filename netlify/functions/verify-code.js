const { createClient } = require('@supabase/supabase-js');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

exports.handler = async (event, context) => {
  // Handle CORS preflight
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: corsHeaders,
      body: '',
    };
  }

  // Only allow POST requests
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: corsHeaders,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  try {
    // Parse request body
    const { accessCode } = JSON.parse(event.body);

    // Validate input
    if (!accessCode) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({ error: 'Access code is required' }),
      };
    }

    // Initialize Supabase client with service role key to bypass RLS
    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_KEY, // Use service role key instead of anon key
      {
        auth: { persistSession: false }
      }
    );

    // Query the database for the access code using the correct Prisma table structure
    const { data: validCode, error: codeError } = await supabase
      .from('access_codes')
      .select(`
        id,
        code,
        isUsed,
        community_pools!inner(name)
      `)
      .eq('code', accessCode.trim())
      .eq('isUsed', false)
      .maybeSingle();

    // Check for database errors
    if (codeError) {
      console.error('Database error:', codeError);
      return {
        statusCode: 500,
        headers: corsHeaders,
        body: JSON.stringify({
          error: 'Database query failed',
          details: codeError.message
        }),
      };
    }

    // Check if code exists and is valid
    if (!validCode) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({
          valid: false,
          error: 'Invalid or used access code'
        }),
      };
    }

    // Handle the community pool data - match Prisma relationship structure
    const communityPoolData = validCode.community_pools;
    const communityPoolName = Array.isArray(communityPoolData)
      ? communityPoolData[0]?.name
      : communityPoolData?.name;

    // Return success response
    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({
        valid: true,
        communityPool: communityPoolName || 'Unknown',
      }),
    };

  } catch (error) {
    console.error('Unexpected error in code verification:', error);
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({
        error: 'Internal server error',
        details: error.message
      }),
    };
  }
};
