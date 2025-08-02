// Supabase Edge Function: Verify Access Code
// This function verifies if an access code is valid and not used

// Declare Deno global for TypeScript
declare const Deno: any;

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from '@supabase/supabase-js';

// Type definitions
interface CommunityPoolData {
  name: string;
}

interface AccessCodeQueryResult {
  id: string;
  code: string;
  isUsed: boolean;
  communityPool: CommunityPoolData;
}

interface VerifyCodeRequest {
  accessCode: string;
}

interface VerifyCodeResponse {
  valid: boolean;
  communityPool?: string;
  error?: string;
}

// CORS headers for cross-origin requests - Enhanced for better compatibility
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-requested-with, accept, origin, referer, user-agent',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, PATCH',
  'Access-Control-Max-Age': '86400',
  'Vary': 'Origin',
};

// Helper function to create JSON response with proper CORS
function createResponse(data: VerifyCodeResponse, status: number = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

// Helper function to create CORS preflight response
function createCorsResponse(): Response {
  return new Response(null, {
    status: 200,
    headers: corsHeaders
  });
}

Deno.serve(async (req: Request): Promise<Response> => {
  // Always handle CORS first - critical for preflight requests
  if (req.method === 'OPTIONS') {
    console.log('Handling CORS preflight request');
    return createCorsResponse();
  }

  console.log(`Received ${req.method} request to verify-code`);

  // Only allow POST requests
  if (req.method !== 'POST') {
    return createResponse({ valid: false, error: 'Method not allowed' }, 405);
  }

  try {
    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY');

    if (!supabaseUrl || !supabaseKey) {
      console.error('Missing Supabase environment variables');
      return createResponse({ valid: false, error: 'Server configuration error' }, 500);
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Parse and validate request body
    let requestData: VerifyCodeRequest;
    try {
      requestData = await req.json();
    } catch {
      return createResponse({ valid: false, error: 'Invalid JSON in request body' }, 400);
    }

    const { accessCode } = requestData;

    // Validate input
    if (!accessCode || typeof accessCode !== 'string' || accessCode.trim().length === 0) {
      return createResponse({ valid: false, error: 'Access code is required' }, 400);
    }

    // Query the database for the access code
    const { data: validCode, error: codeError } = await supabase
      .from('AccessCode')
      .select(`
        id,
        code,
        isUsed,
        CommunityPool!inner(name)
      `)
      .eq('code', accessCode.trim())
      .eq('isUsed', false)
      .maybeSingle();

    // Check for database errors
    if (codeError) {
      console.error('Database error:', codeError);
      return createResponse({ valid: false, error: 'Database query failed' }, 500);
    }

    // Check if code exists and is valid
    if (!validCode) {
      return createResponse({ valid: false, error: 'Invalid or used access code' }, 400);
    }

    // Handle the community pool data (it comes as an array from the join)
    const communityPoolData = (validCode as any).CommunityPool;
    const communityPoolName = Array.isArray(communityPoolData)
      ? communityPoolData[0]?.name
      : communityPoolData?.name;

    // Return success response
    return createResponse({
      valid: true,
      communityPool: communityPoolName || 'Unknown',
    });

  } catch (error) {
    console.error('Unexpected error in code verification:', error);
    return createResponse({ valid: false, error: 'Internal server error' }, 500);
  }
});

/* To invoke locally:

  1. Run `supabase start` (see: https://supabase.com/docs/reference/cli/supabase-start)
  2. Make an HTTP request:

  curl -i --location --request POST 'http://127.0.0.1:54321/functions/v1/verify-code' \
    --header 'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0' \
    --header 'Content-Type: application/json' \
    --data '{"name":"Functions"}'

*/
