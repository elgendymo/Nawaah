import { NextApiRequest, NextApiResponse } from 'next';
import { envConfig } from '@/lib/server/envConfig';
import { secureLog } from '@/lib/server/sanitizeLog';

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
    const config = envConfig();

    // Check environment variables
    const envCheck = {
      NODE_ENV: process.env.NODE_ENV,
      isProd: config.isProd,
      useSupabase: config.useSupabase,
      useSQLite: config.useSQLite,
      hasSupabaseUrl: !!config.supabaseUrl,
      hasServiceKey: !!config.serviceKey,
      hasJwtSecret: !!config.jwtSecret,
      supabaseUrlPrefix: config.supabaseUrl ? config.supabaseUrl.substring(0, 20) + '...' : 'MISSING',
      timestamp: new Date().toISOString()
    };

    // eslint-disable-next-line no-console
    secureLog.info('🔍 Environment check:', envCheck);

    if (config.useSupabase && (!config.supabaseUrl || !config.serviceKey)) {
      return res.status(500).json({
        error: 'Missing Supabase environment variables',
        envCheck,
        requiredVars: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'],
        timestamp: new Date().toISOString()
      });
    }

    // Test Supabase connection if configured
    if (config.useSupabase) {
      try {
        const { createClient } = await import('@supabase/supabase-js');
        const supabase = createClient(
          config.supabaseUrl!,
          config.serviceKey!
        );

        // Simple connection test
        const { error } = await supabase
          .from('users')
          .select('id')
          .limit(1);

        if (error) {
          // eslint-disable-next-line no-console
          secureLog.error('❌ Supabase query error:', error);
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
        // eslint-disable-next-line no-console
        secureLog.error('❌ Supabase connection error:', connectionError);
        return res.status(500).json({
          error: 'Supabase connection failed',
          details: connectionError instanceof Error ? connectionError.message : 'Connection error',
          envCheck,
          timestamp: new Date().toISOString()
        });
      }
    } else {
      // SQLite mode
      return res.status(200).json({
        status: 'OK',
        message: 'SQLite mode - no Supabase connection test needed',
        envCheck,
        connectionTest: 'SKIPPED',
        timestamp: new Date().toISOString()
      });
    }

  } catch (error) {
    // eslint-disable-next-line no-console
    secureLog.error('❌ Debug endpoint error:', error);
    return res.status(500).json({
      error: 'Debug endpoint failed',
      details: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    });
  }
}
