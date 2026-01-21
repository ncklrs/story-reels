/**
 * Campaign Composition API
 * PUT /api/campaigns/:campaignId/composition
 * Updates campaign scenes, overlays, and audio from timeline editor
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { z } from 'zod';

// Validation schemas
const TransitionSchema = z.object({
  type: z.enum(['none', 'crossfade', 'wipe-left', 'wipe-right', 'slide-up', 'slide-down', 'zoom']),
  durationSeconds: z.number().min(0.25).max(1),
});

const SceneSchema = z.object({
  id: z.string(),
  templateId: z.string(),
  templateName: z.string(),
  action: z.string(),
  duration: z.number(),
  cameraHint: z.string().optional(),
  videoJobId: z.string().optional(),
  videoUrl: z.string().optional(),
  thumbnailUrl: z.string().optional(),
  status: z.enum(['pending', 'processing', 'completed', 'failed']).optional(),
  transition: TransitionSchema.optional(),
  trimStart: z.number().optional(),
  trimEnd: z.number().optional(),
});

const OverlayStyleSchema = z.object({
  fontFamily: z.string(),
  fontSize: z.number(),
  fontWeight: z.enum(['normal', 'bold', '100', '200', '300', '400', '500', '600', '700', '800', '900']),
  color: z.string(),
  textAlign: z.enum(['left', 'center', 'right']),
  letterSpacing: z.number().optional(),
  lineHeight: z.number().optional(),
});

const OverlayBackgroundSchema = z.object({
  enabled: z.boolean(),
  color: z.string(),
  opacity: z.number().min(0).max(1),
  padding: z.number(),
  borderRadius: z.number().optional(),
});

const CustomPositionSchema = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
});

const OverlaySchema = z.object({
  id: z.string(),
  type: z.enum(['product-title', 'price', 'cta', 'custom']),
  text: z.string(),
  position: z.enum(['top', 'center', 'bottom', 'custom']),
  customPosition: CustomPositionSchema.optional(),
  style: OverlayStyleSchema,
  animation: z.enum(['none', 'fade', 'slide', 'typewriter']),
  animationDuration: z.number().optional(),
  background: OverlayBackgroundSchema.optional(),
  startTime: z.number(),
  endTime: z.number(),
  sceneId: z.string().optional(),
});

const AudioSchema = z.object({
  trackId: z.string().optional(),
  url: z.string().optional(),
  volume: z.number().min(0).max(100),
  fadeIn: z.number().min(0),
  fadeOut: z.number().min(0),
  customUpload: z.boolean(),
});

const CompositionSchema = z.object({
  scenes: z.array(SceneSchema),
  overlays: z.array(OverlaySchema),
  audio: AudioSchema.optional(),
});

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ campaignId: string }> }
) {
  try {
    const { campaignId } = await params;

    // Check authentication
    const session = await auth();
    if (!session || !session.user || !session.user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;

    // Get campaign and verify ownership
    const campaign = await prisma.uGCCampaign.findUnique({
      where: { id: campaignId },
      select: { id: true, userId: true },
    });

    if (!campaign) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    if (campaign.userId !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Parse and validate request body
    const body = await request.json();
    const validatedData = CompositionSchema.parse(body);

    // Update campaign with new composition data
    const updatedCampaign = await prisma.uGCCampaign.update({
      where: { id: campaignId },
      data: {
        scenes: validatedData.scenes as any,
        overlays: validatedData.overlays as any,
        audio: validatedData.audio as any,
        updatedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      campaign: updatedCampaign,
    });
  } catch (error: any) {
    console.error('Failed to update composition:', error);

    if (error.name === 'ZodError') {
      return NextResponse.json(
        { error: 'Invalid composition data', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to update composition' },
      { status: 500 }
    );
  }
}
