import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

/**
 * Generate All Scenes for Campaign
 * POST /api/campaigns/:campaignId/generate
 *
 * Creates video generation jobs for all scenes in the campaign
 */
export async function POST(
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

    // Get campaign with product data
    const campaign = await prisma.uGCCampaign.findFirst({
      where: {
        id: campaignId,
        userId: session.user.id!,
      },
      include: {
        product: true,
        store: true,
      },
    });

    if (!campaign) {
      return NextResponse.json(
        { error: 'Campaign not found or access denied' },
        { status: 404 }
      );
    }

    if (!campaign.scenes || (campaign.scenes as any[]).length === 0) {
      return NextResponse.json(
        { error: 'Campaign has no scenes to generate' },
        { status: 400 }
      );
    }

    // Update campaign status to generating
    await prisma.uGCCampaign.update({
      where: { id: campaignId },
      data: { status: 'generating' },
    });

    // Create a storyboard for the campaign
    const storyboard = await prisma.storyboard.create({
      data: {
        userId: session.user.id!,
        name: `Campaign: ${campaign.name}`,
        presetKey: 'product-showcase',
        character: {},
        scenes: campaign.scenes,
      },
    });

    const scenes = campaign.scenes as any[];
    const jobPromises = scenes.map(async (scene: any, index: number) => {
      // Build prompt by replacing product placeholders
      let prompt = scene.action;
      prompt = prompt.replace(/\{product\.title\}/g, campaign.product.title);
      prompt = prompt.replace(/\{product\.description\}/g, campaign.product.description || '');
      prompt = prompt.replace(/\{product\.vendor\}/g, campaign.product.vendor || '');

      // Add camera hint if available
      if (scene.cameraHint) {
        prompt += ` Camera: ${scene.cameraHint}.`;
      }

      // Create video job for this scene
      const videoJob = await prisma.videoJob.create({
        data: {
          id: uuidv4(),
          userId: session.user.id!,
          storyboardId: storyboard.id,
          sceneId: scene.id,
          provider: 'sora', // Default provider
          status: 'pending',
          prompt,
          metadata: {
            campaignId,
            sceneIndex: index,
            sceneName: scene.templateName,
            duration: scene.duration,
          },
        },
      });

      // Update scene with job ID
      scenes[index] = {
        ...scene,
        videoJobId: videoJob.id,
        status: 'pending',
      };

      return videoJob;
    });

    await Promise.all(jobPromises);

    // Update campaign with scene job IDs
    await prisma.uGCCampaign.update({
      where: { id: campaignId },
      data: { scenes },
    });

    return NextResponse.json({
      success: true,
      message: `Started generation for ${scenes.length} scenes`,
      storyboardId: storyboard.id,
    });
  } catch (error: any) {
    console.error('[Campaign Generate] Error:', error);
    return NextResponse.json(
      { error: 'Failed to start scene generation', details: error.message },
      { status: 500 }
    );
  }
}
