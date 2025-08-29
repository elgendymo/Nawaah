import { NextResponse } from 'next/server';
import { envConfig } from '@/lib/server/envConfig';
import { secureLog } from '@/lib/server/sanitizeLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS(): Promise<Response> {
  return new Response(null, { status: 200, headers });
}

export async function GET(req: Request): Promise<Response> {
  try {
    const config = envConfig();
    const envCheck = {
      NODE_ENV: process.env.NODE_ENV,
      isProd: config.isProd,
      useSupabase: config.useSupabase,
      useSQLite: config.useSQLite,
      hasSupabaseUrl: !!config.supabaseUrl,
      hasServiceKey: !!config.serviceKey,
      hasJwtSecret: !!config.jwtSecret,
      supabaseUrlPrefix: config.supabaseUrl ? config.supabaseUrl.substring(0, 20) + '...' : 'MISSING',
      timestamp: new Date().toISOString(),
    };

    secureLog.info('\uD83D\uDD0D Environment check:', envCheck);

    if (config.useSupabase && (!config.supabaseUrl || !config.serviceKey)) {
      return NextResponse.json({
        error: 'Missing Supabase environment variables',
        envCheck,
        requiredVars: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'],
        timestamp: new Date().toISOString(),
      }, { status: 500, headers });
    }

    if (config.useSupabase) {
      try {
        const { createClient } = await import('@supabase/supabase-js');
        const supabase = createClient(
          config.supabaseUrl!,
          config.serviceKey!,
        );
        const { error } = await supabase.from('users').select('id').limit(1);
        if (error) {
          secureLog.error('\u274C Supabase query error:', error);
          return NextResponse.json({
            error: 'Supabase connection failed',
            details: error.message,
            envCheck,
            timestamp: new Date().toISOString(),
          }, { status: 500, headers });
        }
        return NextResponse.json({
          status: 'OK',
          message: 'Supabase connection successful',
          envCheck,
          connectionTest: 'PASSED',
          timestamp: new Date().toISOString(),
        }, { headers });
      } catch (connectionError: any) {
        secureLog.error('\u274C Supabase connection error:', connectionError);
        return NextResponse.json({
          error: 'Supabase connection failed',
          details: connectionError instanceof Error ? connectionError.message : 'Connection error',
          envCheck,
          timestamp: new Date().toISOString(),
        }, { status: 500, headers });
      }
    }

    return NextResponse.json({
      status: 'OK',
      message: 'SQLite mode - no Supabase connection test needed',
      envCheck,
      connectionTest: 'SKIPPED',
      timestamp: new Date().toISOString(),
    }, { headers });
  } catch (error: any) {
    secureLog.error('\u274C Debug endpoint error:', error);
    return NextResponse.json({
      error: 'Debug endpoint failed',
      details: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString(),
    }, { status: 500, headers });
  }
}

export async function POST(req: Request): Promise<Response> {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405, headers });
}
