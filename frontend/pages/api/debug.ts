import { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Check environment variables
    const envCheck = {
      NODE_ENV: process.env.NODE_ENV,
      hasSupabaseUrl: !!process.env.SUPABASE_URL,
      hasSupabaseKey: !!process.env.SUPABASE_ANON_KEY,
      supabaseUrlPrefix: process.env.SUPABASE_URL ? process.env.SUPABASE_URL.substring(0, 20) + '...' : 'MISSING',
      timestamp: new Date().toISOString()
    };

    console.log('🔍 Environment check:', envCheck);

    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
      return res.status(500).json({
        error: 'Missing environment variables',
        envCheck,
        requiredVars: ['SUPABASE_URL', 'SUPABASE_ANON_KEY'],
        timestamp: new Date().toISOString()
      });
    }

    // Test Supabase connection directly
    try {
      const { createClient } = await import('@supabase/supabase-js');
      const supabase = createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_ANON_KEY!
      );

      // Simple connection test
      const { data, error } = await supabase
        .from('access_codes')
        .select('count(*)', { count: 'exact' })
        .limit(1);

      if (error) {
        console.error('❌ Supabase query error:', error);
        return res.status(500).json({
          error: 'Supabase connection failed',
          details: error.message,
          envCheck,
          timestamp: new Date().toISOString()
        });
      }

      return res.status(200).json({
        status: 'OK',
        message: 'Supabase connection successful',
        envCheck,
        connectionTest: 'PASSED',
        timestamp: new Date().toISOString()
      });

    } catch (connectionError) {
      console.error('❌ Supabase connection error:', connectionError);
      return res.status(500).json({
        error: 'Supabase connection failed',
        details: connectionError instanceof Error ? connectionError.message : 'Connection error',
        envCheck,
        timestamp: new Date().toISOString()
      });
    }

  } catch (error) {
    console.error('❌ Debug endpoint error:', error);
    return res.status(500).json({
      error: 'Debug endpoint failed',
      details: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    });
  }
}
