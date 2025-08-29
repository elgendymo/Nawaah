import { NextApiRequest, NextApiResponse } from 'next';
import { randomUUID } from 'crypto';
import { db, isDatabaseConfigured } from '@/lib/server/database';
import { corsMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';
import { secureLog } from '@/lib/server/sanitizeLog';
import { envConfig } from '@/lib/server/envConfig';
import jwt from 'jsonwebtoken';

export const config = {
  runtime: 'nodejs',
  maxDuration: 30,
};

function json(res: NextApiResponse, status: number, body: unknown) {
  res.status(status).json(body);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Security headers first
  securityHeadersMiddleware(req, res);
  if (corsMiddleware(req, res)) return;

  // Only GET
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return json(res, 405, { error: 'method_not_allowed' });
  }

  const requestId = randomUUID();
  const config = envConfig();

  try {
    // Check database configuration
    if (!isDatabaseConfigured()) {
      secureLog.error('community.db_not_configured', { requestId });
      return json(res, 500, { error: 'db_configuration_error' });
    }

    if (!config.jwtSecret) {
      secureLog.error('community.env_missing', { requestId, var: 'JWT_SECRET' });
      return json(res, 500, { error: 'server_configuration_error' });
    }

    // Extract JWT from cookies
    const authToken = req.cookies.auth_token;
    if (!authToken) {
      secureLog.warn('community.no_auth_token', { requestId });
      return json(res, 401, { error: 'authentication_required' });
    }

    // Verify JWT
    let userId: string;
    try {
      const decoded = jwt.verify(authToken, config.jwtSecret) as any;
      userId = decoded.userId;

      if (!userId) {
        throw new Error('Invalid token payload');
      }
    } catch (err) {
      if (err instanceof Error) {
        secureLog.warn('community.invalid_token', { requestId, error: err.message });
      } else {
        secureLog.warn('community.invalid_token', { requestId, error: String(err) });
      }
      return json(res, 401, { error: 'invalid_token' });
    }

    secureLog.info('community.my_pool_request', {
      requestId,
      userId,
      database: config.useSupabase ? 'supabase' : 'sqlite',
    });

    // For SQLite, we need to get user and their community pool
    if (config.useSQLite) {
      // Get user from local database
      const { data: user, error: userErr } = await db.getUserById(userId);
      if (userErr || !user) {
        secureLog.warn('community.user_not_found', { requestId, userId });
        return json(res, 404, { error: 'user_not_found' });
      }

      // Get community pool using the proper database method
      const { data: pool, error: poolErr } = await db.getCommunityPoolById(user.communityPoolId || 1);

      if (poolErr) {
        secureLog.error('community.pool_query_failed', { requestId, error: poolErr.message });
        // Fallback to default pool for local development
        return json(res, 200, {
          pool: {
            id: '1',
            name: 'Local Development Pool',
            location: 'Localhost',
            description: 'Development community for testing',
          }
        });
      }

      if (!pool) {
        // Fallback to default pool if not found
        return json(res, 200, {
          pool: {
            id: user.communityPoolId?.toString() || '1',
            name: 'Local Development Pool',
            location: 'Localhost',
            description: 'Development community for testing',
          }
        });
      }

      return json(res, 200, {
        pool: {
          id: pool.id.toString(),
          name: pool.name,
          location: pool.location || 'Localhost',
          description: pool.description || 'Development community for testing',
        }
      });
    }

    // For Supabase production, get from user metadata
    if (config.useSupabase) {
      const { createClient } = await import('@supabase/supabase-js');
      const supabaseAdmin = createClient(
        config.supabaseUrl!,
        config.serviceKey!
      );

      // Get user from Supabase Auth
      const { data: authUser, error: authErr } = await supabaseAdmin.auth.admin.getUserById(userId);
      if (authErr || !authUser.user) {
        secureLog.warn('community.supabase_user_not_found', { requestId, userId });
        return json(res, 404, { error: 'user_not_found' });
      }

      const metadata = authUser.user.user_metadata;
      if (!metadata?.communityPoolId || !metadata?.communityPoolName) {
        secureLog.warn('community.no_pool_metadata', { requestId, userId });
        return json(res, 404, { error: 'community_pool_not_found' });
      }

      return json(res, 200, {
        pool: {
          id: metadata.communityPoolId,
          name: metadata.communityPoolName,
          location: metadata.communityPoolLocation || '',
          description: metadata.communityPoolDescription || '',
        }
      });
    }

    // Fallback
    secureLog.error('community.no_database_config', { requestId });
    return json(res, 500, { error: 'server_configuration_error' });

  } catch (err: any) {
    secureLog.error('community.unexpected_error', {
      requestId,
      err: { message: err?.message, code: err?.code, stack: err?.stack },
    });
    return json(res, 500, { error: 'internal_server_error', requestId });
  }
}
