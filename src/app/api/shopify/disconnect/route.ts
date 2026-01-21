import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { ShopifyClient } from '@/lib/integrations/shopify';
import { decryptApiKey } from '@/lib/encryption';

/**
 * Disconnect Shopify Store
 * POST /api/shopify/disconnect
 *
 * Revokes access token with Shopify API and deletes store and all associated products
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

    // Attempt to revoke access token with Shopify API
    try {
      const decryptedToken = await decryptApiKey(store.accessToken);
      const shopifyClient = new ShopifyClient(store.shopDomain, decryptedToken);
      await shopifyClient.revokeAccess();
      console.log('[Shopify] Access token revoked successfully');
    } catch (revokeError: any) {
      // Log the error but continue with deletion
      // The token might already be invalid or the store might be inaccessible
      console.warn('[Shopify] Failed to revoke access token:', revokeError.message);
    }

    // Delete store and all associated products (cascade delete)
    await prisma.shopifyStore.delete({
      where: { id: storeId },
    });

    console.log('[Shopify] Store disconnected', {
      storeId,
      shopDomain: store.shopDomain,
      userId: session.user.id,
    });

    return NextResponse.json({
      success: true,
      message: 'Store disconnected successfully',
    });
  } catch (error: any) {
    console.error('[Shopify] Disconnect error:', error);
    return NextResponse.json(
      { error: 'Failed to disconnect store', details: error.message },
      { status: 500 }
    );
  }
}
