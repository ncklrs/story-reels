import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { PrismaClient } from '@prisma/client';
import { remotionRenderQueue } from '@/lib/queues/remotion-render-queue';
import { getCompositionDimensions } from '@/lib/exportFormats';

const prisma = new PrismaClient();

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ campaignId: string }> }
) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { campaignId } = await params;
    const body = await req.json();
    const exportFormat = body.exportFormat || { aspectRatio: '16:9', resolution: '1080p' };

    // Get campaign with scenes
    const campaign = await prisma.uGCCampaign.findUnique({
      where: {
        id: campaignId,
        userId: session.user.id,
      },
      include: {
        product: true,
      },
    });

    if (!campaign) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    // Check if all scenes are complete
    const scenes = campaign.scenes as any[];
    const allScenesComplete = scenes.every((s) => s.status === 'completed');

    if (!allScenesComplete) {
      return NextResponse.json(
        { error: 'All scenes must be completed before composing' },
        { status: 400 }
      );
    }

    // Get overlays and audio from campaign
    const overlays = (campaign.overlays as any[]) || [];
    const audioConfig = campaign.audio as any;

    // Create ProductVideo record
    const productVideo = await prisma.productVideo.create({
      data: {
        campaignId: campaign.id,
        productId: campaign.productId,
        style: campaign.style || 'ugc',
        duration: scenes.reduce((total, s) => total + (s.duration || 5), 0),
        status: 'pending',
        scenes: scenes,
        exportFormat: exportFormat,
      },
    });

    // Prepare scenes for Remotion
    const remotionScenes = scenes.map((scene) => ({
      videoUrl: scene.videoUrl,
      durationInFrames: (scene.duration || 5) * 30, // Convert seconds to frames at 30fps
      transition: {
        type: scene.transition?.type || 'none',
        durationInFrames: Math.round((scene.transition?.durationSeconds || 0.5) * 30), // Convert seconds to frames at 30fps
      },
    }));

    // Prepare overlays for Remotion
    const remotionOverlays = overlays.map((overlay) => ({
      id: overlay.id,
      text: overlay.text,
      position: overlay.position,
      customPosition: overlay.customPosition,
      style: overlay.style,
      animation: overlay.animation,
      animationDuration: Math.round((overlay.animationDuration || 0.5) * 30), // Convert to frames
      background: overlay.background,
      startFrame: Math.round(overlay.startTime * 30), // Convert seconds to frames
      durationInFrames: Math.round((overlay.endTime - overlay.startTime) * 30), // Convert to frames
    }));

    // Prepare audio for Remotion
    const remotionAudio = audioConfig
      ? {
          url: audioConfig.url,
          volume: audioConfig.volume / 100, // Convert 0-100 to 0-1
          fadeIn: Math.round(audioConfig.fadeIn * 30), // Convert seconds to frames
          fadeOut: Math.round(audioConfig.fadeOut * 30), // Convert seconds to frames
        }
      : undefined;

    // Get composition dimensions for export format
    const dimensions = getCompositionDimensions(exportFormat.aspectRatio, exportFormat.resolution);

    // Enqueue render job
    await remotionRenderQueue.add('render-campaign', {
      productVideoId: productVideo.id,
      scenes: remotionScenes,
      overlays: remotionOverlays,
      audio: remotionAudio,
      exportFormat: {
        ...exportFormat,
        width: dimensions.width,
        height: dimensions.height,
      },
    });

    // Update campaign status
    await prisma.uGCCampaign.update({
      where: { id: campaignId },
      data: { status: 'rendered' },
    });

    return NextResponse.json({
      success: true,
      productVideoId: productVideo.id,
      message: 'Video composition started',
    });
  } catch (error: any) {
    console.error('Failed to compose campaign:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to compose campaign' },
      { status: 500 }
    );
  }
}
