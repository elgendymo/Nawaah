import { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Set CORS headers first
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { accessCode } = req.body;

    if (!accessCode || typeof accessCode !== 'string') {
      return res.status(400).json({
        error: 'Access code is required',
        received: typeof accessCode,
        timestamp: new Date().toISOString()
      });
    }

    console.log('🔍 Frontend verify-code attempt:', {
      codePrefix: accessCode.substring(0, 3),
      environment: process.env.NODE_ENV,
      timestamp: new Date().toISOString()
    });

    // Check if we have a backend URL configured
    const backendUrl = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL;

    if (backendUrl) {
      // Use the backend API (preferred approach)
      console.log('🔄 Forwarding to backend API');

      try {
        const response = await fetch(`${backendUrl}/api/auth/verify-code`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ accessCode })
        });

        const data = await response.json();

        if (!response.ok) {
          console.log('⚠️ Backend verification failed:', data);
          return res.status(response.status).json(data);
        }

        console.log('✅ Backend verification successful');
        return res.status(200).json({
          valid: true,
          communityPool: data.communityPool,
          poolDetails: {
            name: data.communityPool || 'Unknown Pool',
            // Backend might not return full pool details, so we provide defaults
            id: null,
            location: 'Unknown Location',
            description: 'No description'
          },
          timestamp: new Date().toISOString()
        });

      } catch (backendError) {
        console.error('❌ Backend API call failed:', backendError);
        // Fall through to Supabase direct access
      }
    }

    // Fallback to direct Supabase access (requires proper privileges)
    console.log('🔄 Using direct Supabase access');

    // Check environment variables - prefer service role key for server-side operations
    if (!process.env.SUPABASE_URL) {
      console.error('❌ Missing Supabase URL');
      return res.status(500).json({
        error: 'Database configuration error',
        details: 'Missing Supabase URL',
        timestamp: new Date().toISOString()
      });
    }

    // Use service role key if available (for server-side operations), otherwise fall back to anon key
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
    if (!supabaseKey) {
      console.error('❌ Missing Supabase credentials');
      return res.status(500).json({
        error: 'Database configuration error',
        details: 'Missing Supabase credentials',
        hasUrl: Boolean(process.env.SUPABASE_URL),
        hasServiceRoleKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
        hasAnonKey: Boolean(process.env.SUPABASE_ANON_KEY),
        timestamp: new Date().toISOString()
      });
    }

    // Connect to Supabase
    let supabase;
    try {
      const { createClient } = await import('@supabase/supabase-js');
      supabase = createClient(
        process.env.SUPABASE_URL!,
        supabaseKey
      );
      console.log('✅ Supabase client created successfully');
    } catch (importError) {
      console.error('❌ Failed to import or create Supabase client:', importError);
      return res.status(500).json({
        error: 'Supabase import failed',
        details: importError instanceof Error ? importError.message : 'Import error',
        timestamp: new Date().toISOString()
      });
    }

    // Query access codes directly
    let result;
    try {
      console.log('🔍 Querying access code:', accessCode.substring(0, 3) + '***');

      result = await supabase
        .from('access_codes')
        .select(`
          id, code, isUsed,
          community_pools (id, name, location, description)
        `)
        .eq('code', accessCode)
        .eq('isUsed', false)
        .single();

      console.log('📊 Query result:', {
        hasData: !!result.data,
        hasError: !!result.error,
        errorMessage: result.error?.message || 'none',
        timestamp: new Date().toISOString()
      });

    } catch (queryError) {
      console.error('❌ Supabase query failed:', queryError);
      return res.status(500).json({
        error: 'Database query failed',
        details: queryError instanceof Error ? queryError.message : 'Query error',
        timestamp: new Date().toISOString()
      });
    }

    if (result.error) {
      console.error('❌ Database query error:', result.error);

      // Check for specific permission errors
      if (result.error.code === '42501' || result.error.message.includes('permission denied')) {
        return res.status(500).json({
          error: 'Database permission error',
          details: 'The database role does not have sufficient privileges. Please run the privilege grant script in Supabase.',
          solution: 'Execute the SQL commands in scripts/fix-supabase-privileges.sql in your Supabase SQL Editor',
          code: result.error.code,
          timestamp: new Date().toISOString()
        });
      }

      // Check if it's a table not found error
      if (result.error.message.includes('relation "access_codes" does not exist')) {
        return res.status(500).json({
          error: 'Database schema error',
          details: 'The access_codes table does not exist in your Supabase database',
          solution: 'Please ensure your Supabase database has been properly set up with the required tables',
          timestamp: new Date().toISOString()
        });
      }

      return res.status(500).json({
        error: 'Database query failed',
        details: result.error.message,
        timestamp: new Date().toISOString()
      });
    }

    if (!result.data) {
      console.log('⚠️ Invalid access code attempt:', {
        codePrefix: accessCode.substring(0, 3),
        timestamp: new Date().toISOString()
      });
      return res.status(400).json({
        error: 'Invalid or used access code',
        timestamp: new Date().toISOString()
      });
    }

    // Handle the response data structure
    const accessCodeData = result.data as any;

    console.log('✅ Access code verified successfully:', {
      codePrefix: accessCode.substring(0, 3),
      communityPool: accessCodeData.community_pools?.name,
      timestamp: new Date().toISOString()
    });

    return res.status(200).json({
      valid: true,
      communityPool: accessCodeData.community_pools?.name || 'Unknown',
      poolDetails: {
        id: accessCodeData.community_pools?.id || null,
        name: accessCodeData.community_pools?.name || 'Unknown Pool',
        location: accessCodeData.community_pools?.location || 'Unknown Location',
        description: accessCodeData.community_pools?.description || 'No description'
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Critical error in verify-code endpoint:', {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString()
    });

    return res.status(500).json({
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    });
  }
}