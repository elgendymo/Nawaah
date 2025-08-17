import type { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { db, isDatabaseConfigured } from '@/lib/server/database';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';
import { secureLog } from '@/lib/server/sanitizeLog';

// --- Config knobs ---
const RATE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_MAX = 10; // max attempts per window

// Zod schema for validation
const VerifyCodeSchema = z.object({
  accessCode: z.string().trim().min(1, 'Access code is required').max(128),
});

function json(res: NextApiResponse, status: number, body: unknown) {
  res.status(status).json(body);
}

function redactCode(code: string) {
  // Redact for logs: show first 2 chars only
  return code.length <= 2 ? '***' : `${code.substring(0, 2)}***`;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Security headers first
  securityHeadersMiddleware(req, res);
  if (corsMiddleware(req, res)) return;

  // Only POST
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return json(res, 405, { error: 'method_not_allowed' });
  }

  // Rate limiting
  if (rateLimitMiddleware(req, res, { windowMs: RATE_WINDOW_MS, max: RATE_MAX })) {
    return;
  }

  const requestId = randomUUID();

  try {
    // Validate input
    const parsed = VerifyCodeSchema.safeParse(req.body);
    if (!parsed.success) {
      secureLog.warn('verify_code.validation_failed', { requestId, issues: parsed.error.issues });
      return json(res, 400, { error: 'validation_error', details: parsed.error.flatten() });
    }

    const accessCode = parsed.data.accessCode.toUpperCase();

    // Check database configuration
    if (!isDatabaseConfigured()) {
      secureLog.error('verify_code.db_not_configured', { requestId });
      return json(res, 500, { error: 'server_configuration_error' });
    }

    secureLog.info('verify_code.attempt', {
      requestId,
      code: redactCode(accessCode),
      ip: (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown',
    });

    // Check if access code exists (both used and unused)
    const { data: validCode, error: codeErr } = await db.getAccessCode(accessCode);

    if (codeErr) {
      secureLog.error('verify_code.db_error', { requestId, error: codeErr.message });
      return json(res, 500, { error: 'internal_server_error' });
    }

    if (!validCode) {
      secureLog.warn('verify_code.invalid_code', { requestId, code: redactCode(accessCode) });
      return json(res, 400, {
        error: 'invalid_access_code',
        message: 'Access code not found',
        valid: false
      });
    }

    // If the code is used, check if it's for an incomplete profile
    if (validCode.is_used || validCode.isUsed) {
      try {
        // Find the user associated with this access code
        const { data: users } = await db.getUsersByAccessCode ?
          await db.getUsersByAccessCode(accessCode) :
          await db.getUsersByCommunityPool(validCode.community_pools?.id || validCode.communityPools?.id || 1);

        let incompleteUser = null;

        if (users && users.length > 0) {
          // Check each user to see if any have incomplete profiles
          for (const user of users) {
            const { data: profile } = await db.getProfileByUserId(user.id);
            const isComplete = profile ? (
              profile.firstName &&
              profile.lastName &&
              profile.age &&
              profile.gender &&
              profile.city &&
              profile.willingToRelocate &&
              profile.prayerFrequency &&
              profile.hijabView &&
              profile.educationLevel &&
              profile.smokingView &&
              (profile.hasChildren !== null) &&
              (profile.wantsChildren !== null) &&
              profile.deenRank &&
              profile.familyRank &&
              profile.careerRank &&
              profile.financialStabilityRank &&
              profile.lifestyleRank &&
              profile.isComplete
            ) : false;

            if (!profile || !isComplete) {
              incompleteUser = user;
              break;
            }
          }
        }

        if (incompleteUser) {
          // Allow resumption for incomplete profiles
          secureLog.info('verify_code.incomplete_profile_resumption', {
            requestId,
            code: redactCode(accessCode),
            userId: incompleteUser.id,
            communityPool: validCode.community_pools?.name,
          });

          return json(res, 200, {
            valid: true,
            resumeIncomplete: true,
            communityPool: {
              id: validCode.community_pools?.id || validCode.communityPools?.id || 1,
              name: validCode.community_pools?.name,
              location: validCode.community_pools?.location,
              description: validCode.community_pools?.description,
            },
            requestId,
          });
        } else {
          // Code is used and profile is complete
          secureLog.warn('verify_code.code_already_used_complete', { requestId, code: redactCode(accessCode) });
          return json(res, 400, {
            error: 'access_code_already_used',
            message: 'Access code has already been used for a completed profile',
            valid: false
          });
        }
      } catch (profileCheckErr) {
        secureLog.warn('verify_code.profile_check_failed', {
          requestId,
          code: redactCode(accessCode),
          err: (profileCheckErr as any)?.message
        });
        // If we can't check profile status, treat as already used
        return json(res, 400, {
          error: 'access_code_already_used',
          message: 'Access code has already been used',
          valid: false
        });
      }
    }

    // Code is valid and unused - return the format the frontend expects
    secureLog.info('verify_code.success', {
      requestId,
      code: redactCode(accessCode),
      communityPool: validCode.community_pools?.name,
    });

    return json(res, 200, {
      valid: true,
      communityPool: {
        id: validCode.community_pools?.id || validCode.communityPools?.id || 1,
        name: validCode.community_pools?.name,
        location: validCode.community_pools?.location,
        description: validCode.community_pools?.description,
      },
      requestId,
    });

  } catch (err: any) {
    secureLog.error('verify_code.unexpected', {
      requestId,
      err: { message: err?.message, code: err?.code, stack: err?.stack },
    });
    return json(res, 500, { error: 'internal_server_error', requestId });
  }
}