import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { createCheckoutSession } from '@/lib/integrations/stripe';
import { getCreditPack, CREDIT_PACKS } from '@/lib/pricing';

/**
 * POST /api/payments/checkout
 *
 * Creates a Stripe Checkout session for credit purchase.
 *
 * Request body:
 * - creditPackId: ID of the credit pack to purchase (10, 50, 100, 500)
 *
 * Response:
 * - url: Stripe Checkout URL for redirect
 * - sessionId: Stripe session ID
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { creditPackId } = body;

    if (!creditPackId) {
      return NextResponse.json(
        { error: 'Missing required field: creditPackId' },
        { status: 400 }
      );
    }

    // Validate credit pack ID
    const validPackIds = CREDIT_PACKS.map((p) => p.id);
    if (!validPackIds.includes(creditPackId)) {
      return NextResponse.json(
        { error: `Invalid creditPackId. Must be one of: ${validPackIds.join(', ')}` },
        { status: 400 }
      );
    }

    const creditPack = getCreditPack(creditPackId);
    if (!creditPack) {
      return NextResponse.json(
        { error: 'Credit pack not found' },
        { status: 404 }
      );
    }

    // Create Stripe Checkout session
    const { url, sessionId } = await createCheckoutSession({
      userId: session.user.id,
      userEmail: session.user.email || undefined,
      creditPackId,
    });

    console.log('[Payments Checkout] Created checkout session', {
      userId: session.user.id,
      creditPackId,
      credits: creditPack.credits,
      price: creditPack.priceUSD,
      sessionId,
    });

    return NextResponse.json({ url, sessionId });
  } catch (error: any) {
    console.error('[Payments Checkout] Error:', error);
    return NextResponse.json(
      { error: 'Failed to create checkout session' },
      { status: 500 }
    );
  }
}
