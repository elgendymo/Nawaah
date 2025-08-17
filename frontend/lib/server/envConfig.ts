/**
 * Read env with fallback order. First present wins.
 */
function readEnv(keys: string[]): string | undefined {
  for (const k of keys) {
    const v = process.env[k];
    if (typeof v === 'string' && v.length > 0) return v;
  }
  return undefined;
}

export type EnvSnapshot = Readonly<{
  isProd: boolean;
  forceSupabase: boolean;
  forceSQLite: boolean;
  useSupabase: boolean;
  useSQLite: boolean;
  supabaseUrl?: string;
  serviceKey?: string;
  jwtSecret?: string;
}>;

/**
 * Take a snapshot of env-derived flags/values.
 * Kept as a function so tests can swap process.env between calls if needed.
 */
export function envConfig(): EnvSnapshot {
  const isProd = process.env.NODE_ENV === 'production';
  const forceSupabase = process.env.FORCE_SUPABASE === 'true';
  const forceSQLite = process.env.FORCE_SQLITE === 'true';

  const useSupabase = (isProd && !forceSQLite) || forceSupabase;
  const useSQLite = (!isProd && !forceSupabase) || forceSQLite;

  const supabaseUrl = useSupabase
    ? readEnv(isProd ? ['SUPABASE_URL'] : ['LOCAL_SUPABASE_URL', 'SUPABASE_URL'])
    : undefined;

  const serviceKey = useSupabase
    ? readEnv(isProd
        ? ['SUPABASE_SERVICE_ROLE_KEY']
        : ['LOCAL_SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SERVICE_ROLE_KEY']
      )
    : undefined;

  const jwtSecret = readEnv(
    isProd
      ? ['SUPABASE_JWT_SECRET', 'JWT_SECRET']
      : ['LOCAL_JWT_SECRET', 'JWT_SECRET', 'SUPABASE_JWT_SECRET']
  );

  return Object.freeze({
    isProd,
    forceSupabase,
    forceSQLite,
    useSupabase,
    useSQLite,
    supabaseUrl,
    serviceKey,
    jwtSecret,
  });
}
