import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { addProductSyncJob } from '@/lib/queues/shopify-sync-queue';

/**
 * Trigger Shopify Product Sync
 * POST /api/shopify/products/sync
 *
 * Initiates a background job to sync products from Shopify
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { storeId } = body;

    if (!storeId) {
      return NextResponse.json(
        { error: 'Missing storeId parameter' },
        { status: 400 }
      );
    }

    // Verify store belongs to user
    const store = await prisma.shopifyStore.findFirst({
      where: {
        id: storeId,
        userId: session.user.id!,
      },
    });

    if (!store) {
      return NextResponse.json(
        { error: 'Store not found or access denied' },
        { status: 404 }
      );
    }

    if (!store.isActive) {
      return NextResponse.json(
        { error: 'Store is not active' },
        { status: 400 }
      );
    }

    // Add sync job to queue
    const job = await addProductSyncJob({
      storeId: store.id,
      userId: session.user.id!,
      shopDomain: store.shopDomain,
      fullSync: true,
    });

    console.log('[Shopify] Product sync job created', {
      jobId: job.id,
      storeId: store.id,
      shop: store.shopDomain,
    });

    return NextResponse.json({
      success: true,
      jobId: job.id,
      message: 'Product sync started',
    });
  } catch (error: any) {
    console.error('[Shopify] Sync error:', error);
    return NextResponse.json(
      { error: 'Failed to start product sync', details: error.message },
      { status: 500 }
    );
  }
}
