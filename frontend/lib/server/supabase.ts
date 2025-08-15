import { createClient } from '@supabase/supabase-js';

// Get environment variables with fallback handling
const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Enhanced error handling for missing environment variables
if (!supabaseUrl || !supabaseKey) {
  const missingVars = [];
  if (!supabaseUrl) missingVars.push('SUPABASE_URL');
  if (!supabaseKey) missingVars.push('SUPABASE_ANON_KEY');

  console.error(`Missing Supabase environment variables: ${missingVars.join(', ')}`);
  console.error('Please set these variables in your .env.local file or Vercel environment settings');

  // Don't throw an error during module initialization - let individual API calls handle it
}

// Create Supabase client with error handling
export const supabase = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey)
  : null;

// Helper function to check if Supabase is configured
export const isSupabaseConfigured = (): boolean => {
  return !!(supabaseUrl && supabaseKey && supabase);
};
