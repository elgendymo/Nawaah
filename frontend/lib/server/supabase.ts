import { createClient } from '@supabase/supabase-js';
import { envConfig } from './envConfig';
import { logger } from '@/lib/logging';

// Get configuration from envConfig module
const getSupabaseClient = () => {
  const config = envConfig();

  // For server-side usage, prioritize server environment variables
  const supabaseUrl =
    config.supabaseUrl || process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = config.serviceKey || process.env.SUPABASE_SERVICE_ROLE_KEY;

  // Enhanced error handling for missing environment variables
  if (!supabaseUrl || !supabaseKey) {
    const missingVars = [];
    if (!supabaseUrl) missingVars.push('SUPABASE_URL');
    if (!supabaseKey) missingVars.push('SUPABASE_SERVICE_ROLE_KEY');

    logger.error(`Missing Supabase environment variables: ${missingVars.join(', ')}`);
    logger.error('Please set these variables in your .env.local file or Vercel environment settings');

    return null;
  }

  // Debug log for Supabase initialization
  logger.debug('supabase.server.init', {
    url: supabaseUrl,
    hasServiceKey: Boolean(supabaseKey),
  });

  return createClient(supabaseUrl, supabaseKey);
};

// Create Supabase client with error handling
export const supabase = getSupabaseClient();

// Helper function to check if Supabase is configured
export const isSupabaseConfigured = (): boolean => {
  const config = envConfig();
  return config.useSupabase && !!config.supabaseUrl && !!supabase;
};
