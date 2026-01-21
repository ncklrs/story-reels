import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';

/**
 * Shopify OAuth Connection - Initiate Flow
 * GET /api/shopify/connect
 *
 * Redirects user to Shopify OAuth consent screen
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in.' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const shop = searchParams.get('shop');

    if (!shop) {
      return NextResponse.json(
        { error: 'Missing shop parameter' },
        { status: 400 }
      );
    }

    // Validate shop domain format
    const shopDomain = shop.includes('.myshopify.com') ? shop : `${shop}.myshopify.com`;
    const shopDomainRegex = /^[a-zA-Z0-9][a-zA-Z0-9-]*\.myshopify\.com$/;

    if (!shopDomainRegex.test(shopDomain)) {
      return NextResponse.json(
        { error: 'Invalid shop domain format' },
        { status: 400 }
      );
    }

    const clientId = process.env.SHOPIFY_CLIENT_ID;
    const redirectUri = process.env.SHOPIFY_REDIRECT_URI;
    const scopes = 'read_products,read_inventory,read_files,read_product_listings';

    if (!clientId || !redirectUri) {
      console.error('[Shopify] Missing environment variables');
      return NextResponse.json(
        { error: 'Shopify integration not configured' },
        { status: 500 }
      );
    }

    // Generate state token for CSRF protection
    const state = Buffer.from(
      JSON.stringify({
        userId: session.user.id,
        timestamp: Date.now(),
      })
    ).toString('base64');

    // Build Shopify OAuth URL
    const authUrl = new URL(`https://${shopDomain}/admin/oauth/authorize`);
    authUrl.searchParams.set('client_id', clientId);
    authUrl.searchParams.set('scope', scopes);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('state', state);

    console.log('[Shopify] Redirecting to OAuth consent', {
      shop: shopDomain,
      scopes,
      userId: session.user.id,
    });

    return NextResponse.redirect(authUrl.toString());
  } catch (error: any) {
    console.error('[Shopify] Connection error:', error);
    return NextResponse.json(
      { error: 'Failed to initiate Shopify connection', details: error.message },
      { status: 500 }
    );
  }
}
