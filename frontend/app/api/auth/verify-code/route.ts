import { NextResponse } from 'next/server';
import { verifyAccessAndIssueToken } from '@/lib/server/access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const accessCode = String(body.accessCode ?? '').trim().toLowerCase();

    if (!accessCode) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Access code is required',
          errorCode: 'MISSING_ACCESS_CODE'
        }, 
        { status: 400 }
      );
    }

    const { ok, next, token, progress, userId, poolId, errorCode, traceId } = 
      await verifyAccessAndIssueToken(accessCode);

    const response = NextResponse.json(
      { 
        success: ok,
        valid: ok,
        next, 
        progress, 
        userId, 
        poolId, 
        authToken: token, 
        errorCode, 
        traceId,
        ...(ok ? {} : { error: 'Invalid access code' })
      },
      { 
        status: ok ? 200 : 401,
        headers: { 'Cache-Control': 'no-store' } 
      }
    );

    if (ok && token) {
      const parts = [
        `auth_token=${encodeURIComponent(token)}`,
        'Path=/',
        'HttpOnly',
        'Secure',
        'SameSite=Lax',
        `Max-Age=${60 * 60 * 24 * 90}`,
      ];
      if (process.env.AUTH_COOKIE_DOMAIN) parts.push(`Domain=${process.env.AUTH_COOKIE_DOMAIN}`);
      response.headers.append('Set-Cookie', parts.filter(Boolean).join('; '));
    }

    return response;
  } catch (error) {
    console.error('Error in verify-code endpoint:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: 'Internal server error',
        errorCode: 'INTERNAL_ERROR'
      }, 
      { status: 500 }
    );
  }
}