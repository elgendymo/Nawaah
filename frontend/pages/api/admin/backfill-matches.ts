import type { NextApiRequest, NextApiResponse } from 'next';
import { corsMiddleware, rateLimitMiddleware, securityHeadersMiddleware } from '@/lib/server/middleware';
import { MatchingService } from '@/lib/matching/service';
import { DatabaseFactory } from '@/lib/server/database';
import { secureLog } from '@/lib/server/sanitizeLog';

const RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const RATE_MAX = 10; // max 10 backfill operations per hour

// Admin API key - should be different from internal API key
const ADMIN_API_KEY = process.env.ADMIN_API_KEY || process.env.INTERNAL_API_KEY || 'dev-admin-key-not-secure';

interface BackfillRequest {
  communityPoolId: string;
  seekerIds?: string[]; // Optional: specific seekers to backfill
  startDate?: string; // Optional: backfill from this date
  endDate?: string; // Optional: backfill until this date
  dryRun?: boolean; // Optional: preview without executing
  matchRound?: number; // Optional: specific match round
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Security headers first
  securityHeadersMiddleware(req, res);
  if (corsMiddleware(req, res)) return;

  // Only POST
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  // Rate limiting
  if (rateLimitMiddleware(req, res, { windowMs: RATE_WINDOW_MS, max: RATE_MAX })) {
    return;
  }

  // Admin API key authentication
  const apiKey = req.headers['x-admin-key'] || req.headers['x-api-key'] || req.body.adminKey;
  if (apiKey !== ADMIN_API_KEY) {
    secureLog.warn('admin.backfill.unauthorized', {
      providedKey: apiKey ? 'provided' : 'missing',
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress,
      userAgent: req.headers['user-agent'],
    });
    return res.status(401).json({ error: 'unauthorized' });
  }

  const {
    communityPoolId,
    seekerIds,
    startDate,
    endDate,
    dryRun = false,
    matchRound
  }: BackfillRequest = req.body;

  if (!communityPoolId) {
    return res.status(400).json({
      error: 'validation_error',
      message: 'communityPoolId is required'
    });
  }

  const requestId = Math.random().toString(36).substring(2, 15);

  try {
    secureLog.info('admin.backfill.started', {
      requestId,
      communityPoolId,
      seekerCount: seekerIds?.length || 'all',
      startDate,
      endDate,
      dryRun,
      matchRound,
    });

    const matchingService = new MatchingService();
    const db = DatabaseFactory.createClient();

    // Step 1: Get target seekers
    let targetSeekers: any[] = [];
    
    if (seekerIds && seekerIds.length > 0) {
      // Specific seekers provided
      for (const seekerId of seekerIds) {
        const { data: user } = await db.getUserById(seekerId);
        if (user) {
          targetSeekers.push({ id: seekerId, email: user.email });
        }
      }
    } else {
      // Get all active seekers in the community pool
      const { data: allSeekers } = await db.getActiveSeekers();
      if (allSeekers) {
        targetSeekers = allSeekers.filter((s: any) => s.communityPoolId === communityPoolId);
      }
    }

    if (targetSeekers.length === 0) {
      return res.status(404).json({
        error: 'no_seekers_found',
        message: 'No eligible seekers found for backfill'
      });
    }

    // Step 2: Determine match round
    const finalMatchRound = matchRound || Math.floor(Date.now() / 1000);

    // Step 3: Execute backfill (or preview)
    const results = {
      requestId,
      communityPoolId,
      targetSeekers: targetSeekers.length,
      processedSeekers: 0,
      failedSeekers: 0,
      totalMatches: 0,
      matchRound: finalMatchRound,
      dryRun,
      executedAt: new Date().toISOString(),
      seekerResults: [] as any[],
      errors: [] as any[]
    };

    for (const seeker of targetSeekers) {
      try {
        if (dryRun) {
          // Dry run - just preview matches
          const preview = await matchingService.generateMatchPreview(seeker.id);
          results.seekerResults.push({
            seekerId: seeker.id,
            email: seeker.email,
            potentialMatches: preview.length,
            topScore: preview[0]?.pct || 0,
            preview: preview.slice(0, 3).map(m => ({
              candidateId: m.user.id,
              score: m.pct,
              reasons: m.reasons?.map(r => r.note).slice(0, 2) || []
            }))
          });
          results.totalMatches += preview.length;
        } else {
          // Actually generate matches
          await matchingService.generateMatches(seeker.id, finalMatchRound, 'backfill');
          
          // Get generated matches count for reporting
          const preview = await matchingService.generateMatchPreview(seeker.id);
          results.seekerResults.push({
            seekerId: seeker.id,
            email: seeker.email,
            generatedMatches: preview.length,
            topScore: preview[0]?.pct || 0
          });
          results.totalMatches += preview.length;
        }
        
        results.processedSeekers++;
      } catch (error: unknown) {
        results.failedSeekers++;
        results.errors.push({
          seekerId: seeker.id,
          error: String(error)
        });
        
        secureLog.error('admin.backfill.seeker_error', {
          requestId,
          seekerId: seeker.id,
          error: String(error)
        });
      }
    }

    secureLog.info('admin.backfill.completed', {
      ...results,
      seekerResults: undefined, // Don't log detailed results
      errors: results.errors.length
    });

    return res.status(200).json({
      success: true,
      message: dryRun 
        ? `Backfill preview completed for ${results.processedSeekers} seekers`
        : `Backfill completed for ${results.processedSeekers} seekers`,
      results
    });

  } catch (error: unknown) {
    secureLog.error('admin.backfill.error', {
      requestId,
      communityPoolId,
      error: String(error),
    });

    return res.status(500).json({
      error: 'internal_server_error',
      message: 'Backfill operation failed',
      requestId,
      details: process.env.NODE_ENV === 'development' ? String(error) : undefined
    });
  }
}