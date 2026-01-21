import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';

/**
 * Get Single Product by ID
 * GET /api/shopify/products/:productId
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in.' },
        { status: 401 }
      );
    }

    const { productId } = await params;

    // Find product and verify it belongs to user's store
    const product = await prisma.shopifyProduct.findFirst({
      where: {
        id: productId,
        store: {
          userId: session.user.id!,
        },
      },
      include: {
        store: true,
      },
    });

    if (!product) {
      return NextResponse.json(
        { error: 'Product not found or access denied' },
        { status: 404 }
      );
    }

    // Format response to match ShopifyProduct type
    const formattedProduct = {
      id: product.id,
      shopifyId: product.shopifyId,
      title: product.title,
      description: product.description,
      vendor: product.vendor,
      productType: product.productType,
      tags: product.tags,
      status: product.status.toLowerCase() as 'active' | 'draft' | 'archived',
      price: parseFloat(product.price.toString()),
      compareAtPrice: product.compareAtPrice
        ? parseFloat(product.compareAtPrice.toString())
        : undefined,
      currency: product.currency,
      inventoryCount: product.inventoryCount,
      images: product.images as any,
      handle: product.handle,
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
    };

    return NextResponse.json(formattedProduct);
  } catch (error: any) {
    console.error('[Products] Error fetching product:', error);
    return NextResponse.json(
      { error: 'Failed to fetch product', details: error.message },
      { status: 500 }
    );
  }
}
