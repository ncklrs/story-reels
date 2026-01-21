import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { exchangeCodeForToken, ShopifyClient } from '@/lib/integrations/shopify';
import { encryptApiKey, hashApiKey } from '@/lib/encryption';
import { prisma } from '@/lib/db';

/**
 * Shopify OAuth Callback Handler
 * GET /api/shopify/callback
 *
 * Handles the OAuth callback from Shopify, exchanges code for access token,
 * and stores the encrypted token in the database
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.redirect(
        new URL('/auth/signin?error=unauthorized', request.url)
      );
    }

    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code');
    const shop = searchParams.get('shop');
    const state = searchParams.get('state');
    const error = searchParams.get('error');

    // Check for OAuth denial
    if (error) {
      console.warn('[Shopify] OAuth denied by user', { error, shop });
      return NextResponse.redirect(
        new URL(`/shopify?error=access_denied&message=${encodeURIComponent('You denied access to your Shopify store')}`, request.url)
      );
    }

    // Validate required parameters
    if (!code || !shop || !state) {
      return NextResponse.redirect(
        new URL('/shopify?error=invalid_request&message=Missing required parameters', request.url)
      );
    }

    // Validate state token for CSRF protection
    try {
      const stateData = JSON.parse(Buffer.from(state, 'base64').toString());
      if (stateData.userId !== session.user.id) {
        throw new Error('State token user mismatch');
      }

      // Check state timestamp (should be within 10 minutes)
      const stateAge = Date.now() - stateData.timestamp;
      if (stateAge > 10 * 60 * 1000) {
        throw new Error('State token expired');
      }
    } catch (error: any) {
      console.error('[Shopify] Invalid state token', error);
      return NextResponse.redirect(
        new URL('/shopify?error=invalid_state&message=Security validation failed', request.url)
      );
    }

    const clientId = process.env.SHOPIFY_CLIENT_ID;
    const clientSecret = process.env.SHOPIFY_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      console.error('[Shopify] Missing environment variables');
      return NextResponse.redirect(
        new URL('/shopify?error=configuration_error&message=Shopify integration not configured', request.url)
      );
    }

    // Exchange authorization code for access token
    console.log('[Shopify] Exchanging code for access token', { shop });
    const { accessToken, scope } = await exchangeCodeForToken(
      shop,
      code,
      clientId,
      clientSecret
    );

    // Fetch shop metadata
    console.log('[Shopify] Fetching shop metadata', { shop });
    const shopifyClient = new ShopifyClient(shop, accessToken);
    const shopInfo = await shopifyClient.getShopInfo();

    // Encrypt access token
    const encryptedToken = await encryptApiKey(accessToken);
    const tokenHash = hashApiKey(accessToken);

    // Check if store already exists
    const existingStore = await prisma.shopifyStore.findUnique({
      where: {
        userId_shopDomain: {
          userId: session.user.id!,
          shopDomain: shop,
        },
      },
    });

    if (existingStore) {
      // Update existing store
      await prisma.shopifyStore.update({
        where: { id: existingStore.id },
        data: {
          shopName: shopInfo.name,
          accessToken: encryptedToken,
          tokenHash,
          scopes: scope,
          isActive: true,
          updatedAt: new Date(),
        },
      });

      console.log('[Shopify] Updated existing store connection', {
        storeId: existingStore.id,
        shop,
      });
    } else {
      // Create new store
      await prisma.shopifyStore.create({
        data: {
          userId: session.user.id!,
          shopDomain: shop,
          shopName: shopInfo.name,
          accessToken: encryptedToken,
          tokenHash,
          scopes: scope,
          isActive: true,
        },
      });

      console.log('[Shopify] Created new store connection', { shop });
    }

    // Redirect to success page
    return NextResponse.redirect(
      new URL(`/shopify?success=true&shop=${encodeURIComponent(shopInfo.name)}`, request.url)
    );
  } catch (error: any) {
    console.error('[Shopify] Callback error:', error);
    return NextResponse.redirect(
      new URL(`/shopify?error=connection_failed&message=${encodeURIComponent(error.message || 'Failed to connect to Shopify')}`, request.url)
    );
  }
}
