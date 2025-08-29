import { createClient } from '@supabase/supabase-js';

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Missing Supabase env vars');
  }
  const client = createClient(url, key);
  const { error } = await client.from('access_codes').select('code').limit(1);
  if (error) throw error;
  await client.from('probe_sandbox').insert({ created_at: new Date().toISOString() });
  console.log('db probe ok');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
