import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getBalance } from '@/lib/services/credit-service';

/**
 * GET /api/credits/balance
 *
 * Returns the current user's credit balance.
 * Creates a new balance record if one doesn't exist.
 */
export async function GET() {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in.' },
        { status: 401 }
      );
    }

    const balance = await getBalance(session.user.id);

    return NextResponse.json({
      availableCredits: balance.availableCredits,
      reservedCredits: balance.reservedCredits,
      lifetimeCreditsUsed: balance.lifetimeCreditsUsed,
    });
  } catch (error: any) {
    console.error('[Credits Balance API] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch credit balance' },
      { status: 500 }
    );
  }
}
