/**
 * POST /api/billing/subscribe - Create a usage-based billing subscription
 */

import { NextRequest, NextResponse } from 'next/server';
import { createSubscription, DEFAULT_PRICING } from '@/lib/services/billing-service';
import { getUserIdFromSession } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    // Get user ID from session
    const userId = await getUserIdFromSession();

    if (!userId) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    // Parse request body
    const body = await request.json().catch(() => ({}));
    const {
      planName = 'Video Renders',
      pricePerRender = DEFAULT_PRICING.PRICE_PER_RENDER,
      cappedAmount = DEFAULT_PRICING.MONTHLY_CAP,
    } = body;

    // Create subscription
    const result = await createSubscription(
      userId,
      planName,
      pricePerRender,
      cappedAmount
    );

    return NextResponse.json({
      success: true,
      confirmationUrl: result.confirmationUrl,
    });
  } catch (error) {
    console.error('[API] Error creating subscription:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to create subscription',
      },
      { status: 500 }
    );
  }
}
