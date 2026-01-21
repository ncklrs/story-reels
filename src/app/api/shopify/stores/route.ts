import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';

/**
 * Get User's Shopify Store
 * GET /api/shopify/stores
 *
 * Returns the user's connected Shopify store information
 */
export async function GET() {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in.' },
        { status: 401 }
      );
    }

    const store = await prisma.shopifyStore.findFirst({
      where: {
        userId: session.user.id!,
        isActive: true,
      },
      select: {
        id: true,
        shopDomain: true,
        shopName: true,
        lastSyncedAt: true,
        createdAt: true,
      },
    });

    if (!store) {
      return NextResponse.json(
        { error: 'No active Shopify store found. Please connect your store.' },
        { status: 404 }
      );
    }

    return NextResponse.json(store);
  } catch (error: any) {
    console.error('[Shopify] Store fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch store', details: error.message },
      { status: 500 }
    );
  }
}
