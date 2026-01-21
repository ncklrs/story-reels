import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';

/**
 * GET /api/credits/transactions
 *
 * Returns paginated list of credit transactions for the current user.
 * Sorted by createdAt descending (newest first).
 *
 * Query params:
 * - limit: Number of transactions to return (default 20, max 100)
 * - offset: Number of transactions to skip (default 0)
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in.' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '20', 10), 100);
    const offset = parseInt(searchParams.get('offset') || '0', 10);

    // Get transactions for user
    const transactions = await prisma.creditTransaction.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
      select: {
        id: true,
        amount: true,
        type: true,
        status: true,
        balanceAfter: true,
        videoJobId: true,
        reason: true,
        createdAt: true,
      },
    });

    // Get total count for pagination
    const total = await prisma.creditTransaction.count({
      where: { userId: session.user.id },
    });

    return NextResponse.json({
      transactions: transactions.map((t) => ({
        id: t.id,
        amount: t.amount.toNumber(),
        type: t.type,
        status: t.status,
        balanceAfter: t.balanceAfter.toNumber(),
        videoJobId: t.videoJobId,
        reason: t.reason,
        createdAt: t.createdAt.toISOString(),
      })),
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + transactions.length < total,
      },
    });
  } catch (error: any) {
    console.error('[Credits Transactions API] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch credit transactions' },
      { status: 500 }
    );
  }
}
