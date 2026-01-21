import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';

/**
 * Get Campaign by ID
 * GET /api/campaigns/:campaignId
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ campaignId: string }> }
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in.' },
        { status: 401 }
      );
    }

    const { campaignId } = await params;

    const campaign = await prisma.uGCCampaign.findFirst({
      where: {
        id: campaignId,
        userId: session.user.id!,
      },
      include: {
        product: {
          select: {
            id: true,
            title: true,
            description: true,
            images: true,
            price: true,
            currency: true,
          },
        },
        template: true,
        productVideos: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!campaign) {
      return NextResponse.json(
        { error: 'Campaign not found or access denied' },
        { status: 404 }
      );
    }

    return NextResponse.json(campaign);
  } catch (error: any) {
    console.error('[Campaigns] Get error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch campaign', details: error.message },
      { status: 500 }
    );
  }
}

/**
 * Update Campaign
 * PATCH /api/campaigns/:campaignId
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ campaignId: string }> }
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in.' },
        { status: 401 }
      );
    }

    const { campaignId } = await params;
    const body = await request.json();
    const { name, scenes, style, status } = body;

    // Verify campaign belongs to user
    const existingCampaign = await prisma.uGCCampaign.findFirst({
      where: {
        id: campaignId,
        userId: session.user.id!,
      },
    });

    if (!existingCampaign) {
      return NextResponse.json(
        { error: 'Campaign not found or access denied' },
        { status: 404 }
      );
    }

    // Update campaign
    const campaign = await prisma.uGCCampaign.update({
      where: { id: campaignId },
      data: {
        ...(name && { name }),
        ...(scenes && { scenes }),
        ...(style && { style }),
        ...(status && { status }),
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

    return NextResponse.json(campaign);
  } catch (error: any) {
    console.error('[Campaigns] Update error:', error);
    return NextResponse.json(
      { error: 'Failed to update campaign', details: error.message },
      { status: 500 }
    );
  }
}

/**
 * Delete Campaign
 * DELETE /api/campaigns/:campaignId
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ campaignId: string }> }
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in.' },
        { status: 401 }
      );
    }

    const { campaignId } = await params;

    // Verify campaign belongs to user
    const campaign = await prisma.uGCCampaign.findFirst({
      where: {
        id: campaignId,
        userId: session.user.id!,
      },
    });

    if (!campaign) {
      return NextResponse.json(
        { error: 'Campaign not found or access denied' },
        { status: 404 }
      );
    }

    // Delete campaign (cascade will handle related records)
    await prisma.uGCCampaign.delete({
      where: { id: campaignId },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('[Campaigns] Delete error:', error);
    return NextResponse.json(
      { error: 'Failed to delete campaign', details: error.message },
      { status: 500 }
    );
  }
}
