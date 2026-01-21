import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';

/**
 * Get Campaigns
 * GET /api/campaigns
 *
 * Returns paginated list of campaigns with filtering by status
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
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const status = searchParams.get('status') || '';
    const productId = searchParams.get('productId') || '';

    // Build where clause
    const where: any = {
      userId: session.user.id!,
    };

    if (status) {
      where.status = status;
    }

    if (productId) {
      where.productId = productId;
    }

    // Get total count
    const total = await prisma.uGCCampaign.count({ where });

    // Get paginated campaigns
    const campaigns = await prisma.uGCCampaign.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        product: {
          select: {
            id: true,
            title: true,
            images: true,
          },
        },
        _count: {
          select: {
            productVideos: true,
          },
        },
      },
    });

    return NextResponse.json({
      campaigns,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasMore: page * limit < total,
      },
    });
  } catch (error: any) {
    console.error('[Campaigns] Fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch campaigns', details: error.message },
      { status: 500 }
    );
  }
}

/**
 * Create Campaign
 * POST /api/campaigns
 *
 * Creates a new campaign with selected template and scenes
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
    const { name, productId, storeId, templateId, scenes, style } = body;

    if (!name || !productId || !storeId) {
      return NextResponse.json(
        { error: 'Missing required fields: name, productId, storeId' },
        { status: 400 }
      );
    }

    // Verify product belongs to user's store
    const product = await prisma.shopifyProduct.findFirst({
      where: {
        id: productId,
        storeId,
        store: {
          userId: session.user.id!,
        },
      },
    });

    if (!product) {
      return NextResponse.json(
        { error: 'Product not found or access denied' },
        { status: 404 }
      );
    }

    // Create campaign
    const campaign = await prisma.uGCCampaign.create({
      data: {
        name,
        userId: session.user.id!,
        storeId,
        productId,
        templateId: templateId || null,
        scenes: scenes || [],
        style: style || null,
        status: 'draft',
      },
      include: {
        product: {
          select: {
            id: true,
            title: true,
            images: true,
          },
        },
        template: true,
      },
    });

    return NextResponse.json(campaign, { status: 201 });
  } catch (error: any) {
    console.error('[Campaigns] Create error:', error);
    return NextResponse.json(
      { error: 'Failed to create campaign', details: error.message },
      { status: 500 }
    );
  }
}
