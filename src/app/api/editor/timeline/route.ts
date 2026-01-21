/**
 * Timeline API Routes
 * GET - Load timeline for storyboard
 * POST - Create new timeline from storyboard clips
 * PUT - Update timeline clips and settings
 */

import { NextRequest, NextResponse } from 'next/server';
import { getUserIdFromSession } from '@/lib/auth';
import {
  getTimelineById,
  getTimelineByStoryboardId,
  createTimeline,
  updateTimeline,
} from '@/lib/db/timeline';
import {
  verifyStoryboardOwnership,
  verifyTimelineOwnership,
  unauthorizedResponse,
  forbiddenResponse,
  notFoundResponse,
} from '@/lib/middleware/verify-ownership';
import {
  createTimelineSchema,
  updateTimelineSchema,
  getTimelineSchema,
} from '@/lib/schemas/timeline';
import { prisma } from '@/lib/db';
import { TimelineClip } from '@/lib/types';

/**
 * GET /api/editor/timeline
 * Load timeline for a storyboard or by timeline ID
 * Query params: ?storyboardId=xxx OR ?timelineId=xxx
 */
export async function GET(request: NextRequest) {
  try {
    const userId = await getUserIdFromSession();
    if (!userId) {
      return unauthorizedResponse('Authentication required');
    }

    const { searchParams } = new URL(request.url);
    const storyboardId = searchParams.get('storyboardId');
    const timelineId = searchParams.get('timelineId');

    // Validate query params
    const validation = getTimelineSchema.safeParse({ storyboardId, timelineId });
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid query parameters', details: validation.error.issues },
        { status: 400 }
      );
    }

    let timeline;
    let jobStatuses: Record<string, string> = {};

    if (timelineId) {
      // Verify ownership
      const hasAccess = await verifyTimelineOwnership(timelineId, userId);
      if (!hasAccess) {
        return forbiddenResponse('You do not have permission to access this timeline');
      }

      timeline = await getTimelineById(timelineId);

      // Get job statuses
      if (timeline) {
        const jobs = await prisma.videoJob.findMany({
          where: {
            id: {
              in: timeline.clips.map((c) => c.id),
            },
          },
          select: {
            id: true,
            status: true,
          },
        });

        jobStatuses = jobs.reduce((acc, job) => {
          acc[job.id] = job.status;
          return acc;
        }, {} as Record<string, string>);
      }
    } else if (storyboardId) {
      // Verify ownership
      const hasAccess = await verifyStoryboardOwnership(storyboardId, userId);
      if (!hasAccess) {
        return forbiddenResponse('You do not have permission to access this storyboard');
      }

      timeline = await getTimelineByStoryboardId(storyboardId);

      // Get job statuses
      if (timeline) {
        const jobs = await prisma.videoJob.findMany({
          where: {
            storyboardId: storyboardId,
          },
          select: {
            id: true,
            status: true,
          },
        });

        jobStatuses = jobs.reduce((acc, job) => {
          acc[job.id] = job.status;
          return acc;
        }, {} as Record<string, string>);
      }
    }

    if (!timeline) {
      return notFoundResponse('Timeline');
    }

    return NextResponse.json({
      success: true,
      timeline,
      jobStatuses,
    });
  } catch (error: any) {
    console.error('Get timeline error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to get timeline' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/editor/timeline
 * Create a new timeline from storyboard video jobs
 * Body: { storyboardId: string }
 */
export async function POST(request: NextRequest) {
  try {
    const userId = await getUserIdFromSession();
    if (!userId) {
      return unauthorizedResponse('Authentication required');
    }

    const body = await request.json();

    // Validate request body
    const validation = createTimelineSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid request body', details: validation.error.issues },
        { status: 400 }
      );
    }

    const { storyboardId } = validation.data;

    // Verify ownership
    const hasAccess = await verifyStoryboardOwnership(storyboardId, userId);
    if (!hasAccess) {
      return forbiddenResponse('You do not have permission to access this storyboard');
    }

    // Check if timeline already exists for this storyboard
    const existingTimeline = await getTimelineByStoryboardId(storyboardId);
    if (existingTimeline) {
      return NextResponse.json({
        success: true,
        timeline: existingTimeline,
        message: 'Timeline already exists for this storyboard',
      });
    }

    // Get storyboard with all video jobs (not just completed)
    const storyboard = await prisma.storyboard.findUnique({
      where: { id: storyboardId },
      include: {
        videoJobs: {
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
    });

    if (!storyboard) {
      return notFoundResponse('Storyboard');
    }

    // Check if there are any video jobs
    if (storyboard.videoJobs.length === 0) {
      return NextResponse.json(
        { error: 'No videos found for this storyboard' },
        { status: 400 }
      );
    }

    // Convert video jobs to timeline clips (include all, even if not completed)
    const clips: TimelineClip[] = storyboard.videoJobs.map((job, index) => {
      // Get scene duration from storyboard scenes
      const scenes = storyboard.scenes as any[];
      const scene = scenes.find((s: any) => s.id === job.sceneId);
      const duration = scene?.duration || 8; // Default to 8 seconds if not found

      return {
        id: job.id,
        position: index,
        trimStart: 0,
        trimEnd: duration,
        duration: duration,
        sceneId: job.sceneId,
        videoUrl: job.videoUrl || '', // Will be replaced with signed URL in VideoEditor
      };
    });

    // Create job statuses map
    const jobStatuses = storyboard.videoJobs.reduce((acc, job) => {
      acc[job.id] = job.status as 'completed' | 'processing' | 'pending' | 'failed';
      return acc;
    }, {} as Record<string, string>);

    // Create timeline
    const timeline = await createTimeline(storyboardId, userId, clips);

    return NextResponse.json({
      success: true,
      timeline,
      jobStatuses,
      message: 'Timeline created successfully',
    });
  } catch (error: any) {
    console.error('Create timeline error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to create timeline' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/editor/timeline
 * Update timeline clips and settings
 * Body: { timelineId: string, clips: TimelineClip[], totalDuration: number }
 */
export async function PUT(request: NextRequest) {
  try {
    const userId = await getUserIdFromSession();
    if (!userId) {
      return unauthorizedResponse('Authentication required');
    }

    const body = await request.json();

    // Validate request body
    const validation = updateTimelineSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid request body', details: validation.error.issues },
        { status: 400 }
      );
    }

    const { timelineId, clips, totalDuration } = validation.data;

    // Verify ownership
    const hasAccess = await verifyTimelineOwnership(timelineId, userId);
    if (!hasAccess) {
      return forbiddenResponse('You do not have permission to update this timeline');
    }

    // Update timeline
    const timeline = await updateTimeline(timelineId, clips, totalDuration);

    return NextResponse.json({
      success: true,
      timeline,
      message: 'Timeline updated successfully',
    });
  } catch (error: any) {
    console.error('Update timeline error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to update timeline' },
      { status: 500 }
    );
  }
}
