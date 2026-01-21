import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';

/**
 * Get Shopify Products
 * GET /api/shopify/products
 *
 * Returns paginated list of synced products with filtering and search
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
    const storeId = searchParams.get('storeId');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || '';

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

    // Build where clause
    const where: any = {
      storeId: store.id,
    };

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (status) {
      where.status = status;
    }

    // Get total count
    const total = await prisma.shopifyProduct.count({ where });

    // Get paginated products
    const products = await prisma.shopifyProduct.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        shopifyId: true,
        title: true,
        description: true,
        vendor: true,
        productType: true,
        tags: true,
        status: true,
        price: true,
        compareAtPrice: true,
        currency: true,
        inventoryCount: true,
        images: true,
        handle: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      products,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasMore: page * limit < total,
      },
      store: {
        id: store.id,
        name: store.shopName,
        domain: store.shopDomain,
        lastSyncedAt: store.lastSyncedAt,
      },
    });
  } catch (error: any) {
    console.error('[Shopify] Products fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch products', details: error.message },
      { status: 500 }
    );
  }
}
