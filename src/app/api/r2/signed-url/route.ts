/**
 * R2 Signed URL API Route
 * GET - Generate signed URL for R2 object access
 * Query params: ?key=path/to/file.mp4
 */

import { NextRequest, NextResponse } from 'next/server';
import { getUserIdFromSession } from '@/lib/auth';
import { unauthorizedResponse } from '@/lib/middleware/verify-ownership';
import { getSignedR2Url } from '@/lib/integrations/r2';

/**
 * GET /api/r2/signed-url?key=...
 * Generate a signed URL for accessing an R2 object
 */
export async function GET(request: NextRequest) {
  try {
    // Require authentication
    const userId = await getUserIdFromSession();
    if (!userId) {
      return unauthorizedResponse('Authentication required');
    }

    const { searchParams } = new URL(request.url);
    const key = searchParams.get('key');

    if (!key) {
      return NextResponse.json(
        { error: 'Missing key parameter' },
        { status: 400 }
      );
    }

    // Generate signed URL (expires in 1 hour by default)
    const signedUrl = await getSignedR2Url(key, 3600);

    return NextResponse.json({
      success: true,
      url: signedUrl,
      expiresIn: 3600,
    });
  } catch (error: any) {
    console.error('Error generating signed URL:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate signed URL' },
      { status: 500 }
    );
  }
}
