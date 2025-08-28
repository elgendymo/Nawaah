import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Missing Supabase environment variables: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
}

// Temporary debug log
// eslint-disable-next-line no-console
console.log('backend.supabase.init', {
  url: supabaseUrl,
  hasServiceKey: Boolean(supabaseKey),
});

export const supabase = createClient(supabaseUrl, supabaseKey);
