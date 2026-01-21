/**
 * GET /api/billing/usage - Get current usage statistics
 */

import { NextRequest, NextResponse } from 'next/server';
import { getUsageStats } from '@/lib/services/billing-service';
import { getUserIdFromSession } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    // Get user ID from session
    const userId = await getUserIdFromSession();

    if (!userId) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    // Get usage statistics
    const stats = await getUsageStats(userId);

    if (!stats) {
      return NextResponse.json(
        { error: 'No billing information found. Please set up billing first.' },
        { status: 404 }
      );
    }

    return NextResponse.json(stats);
  } catch (error) {
    console.error('[API] Error getting usage stats:', error);
    return NextResponse.json(
      { error: 'Failed to get usage statistics' },
      { status: 500 }
    );
  }
}
