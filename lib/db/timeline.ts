/**
 * Database helper functions for Timeline CRUD operations
 * Provides data access layer for timelines, edit sessions, and related entities
 */

import { prisma } from '@/lib/db';
import { Timeline, TimelineClip, EditSession, RegenerationRequest, ExportJob } from '@/lib/types';

/**
 * Get timeline by ID with all associated data
 */
export async function getTimelineById(timelineId: string): Promise<Timeline | null> {
  try {
    const timeline = await prisma.timeline.findUnique({
      where: { id: timelineId },
    });

    if (!timeline) {
      return null;
    }

    return {
      id: timeline.id,
      storyboardId: timeline.storyboardId,
      userId: timeline.userId,
      clips: timeline.clips as unknown as TimelineClip[],
      totalDuration: timeline.totalDuration,
      createdAt: timeline.createdAt,
      updatedAt: timeline.updatedAt,
    };
  } catch (error) {
    console.error('Error getting timeline:', error);
    throw error;
  }
}

/**
 * Get timeline by storyboard ID
 */
export async function getTimelineByStoryboardId(storyboardId: string): Promise<Timeline | null> {
  try {
    const timeline = await prisma.timeline.findUnique({
      where: { storyboardId },
    });

    if (!timeline) {
      return null;
    }

    return {
      id: timeline.id,
      storyboardId: timeline.storyboardId,
      userId: timeline.userId,
      clips: timeline.clips as unknown as TimelineClip[],
      totalDuration: timeline.totalDuration,
      createdAt: timeline.createdAt,
      updatedAt: timeline.updatedAt,
    };
  } catch (error) {
    console.error('Error getting timeline by storyboard:', error);
    throw error;
  }
}

/**
 * Create a new timeline from storyboard video jobs
 */
export async function createTimeline(
  storyboardId: string,
  userId: string,
  clips: TimelineClip[]
): Promise<Timeline> {
  try {
    const totalDuration = clips.reduce((sum, clip) => sum + (clip.duration * 1000), 0);

    const timeline = await prisma.timeline.create({
      data: {
        storyboardId,
        userId,
        clips: clips as any, // Prisma Json type
        totalDuration,
      },
    });

    // Create initial edit session
    await prisma.editSession.create({
      data: {
        timelineId: timeline.id,
        userId,
        playheadPosition: 0,
        zoomLevel: 1.0,
        unsavedChanges: false,
      },
    });

    return {
      id: timeline.id,
      storyboardId: timeline.storyboardId,
      userId: timeline.userId,
      clips: timeline.clips as unknown as TimelineClip[],
      totalDuration: timeline.totalDuration,
      createdAt: timeline.createdAt,
      updatedAt: timeline.updatedAt,
    };
  } catch (error) {
    console.error('Error creating timeline:', error);
    throw error;
  }
}

/**
 * Update timeline clips and total duration
 */
export async function updateTimeline(
  timelineId: string,
  clips: TimelineClip[],
  totalDuration: number
): Promise<Timeline> {
  try {
    const timeline = await prisma.timeline.update({
      where: { id: timelineId },
      data: {
        clips: clips as any, // Prisma Json type
        totalDuration,
      },
    });

    return {
      id: timeline.id,
      storyboardId: timeline.storyboardId,
      userId: timeline.userId,
      clips: timeline.clips as unknown as TimelineClip[],
      totalDuration: timeline.totalDuration,
      createdAt: timeline.createdAt,
      updatedAt: timeline.updatedAt,
    };
  } catch (error) {
    console.error('Error updating timeline:', error);
    throw error;
  }
}

/**
 * Delete timeline and associated data
 */
export async function deleteTimeline(timelineId: string): Promise<void> {
  try {
    await prisma.timeline.delete({
      where: { id: timelineId },
    });
  } catch (error) {
    console.error('Error deleting timeline:', error);
    throw error;
  }
}

/**
 * Get edit session for a timeline
 */
export async function getEditSession(timelineId: string): Promise<EditSession | null> {
  try {
    const session = await prisma.editSession.findUnique({
      where: { timelineId },
    });

    if (!session) {
      return null;
    }

    return {
      id: session.id,
      timelineId: session.timelineId,
      userId: session.userId,
      currentClipId: session.currentClipId || undefined,
      playheadPosition: session.playheadPosition,
      zoomLevel: session.zoomLevel,
      lastSaved: session.lastSaved,
      unsavedChanges: session.unsavedChanges,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    };
  } catch (error) {
    console.error('Error getting edit session:', error);
    throw error;
  }
}

/**
 * Update edit session state
 */
export async function updateEditSession(
  timelineId: string,
  updates: {
    currentClipId?: string;
    playheadPosition?: number;
    zoomLevel?: number;
    unsavedChanges?: boolean;
  }
): Promise<EditSession> {
  try {
    const session = await prisma.editSession.update({
      where: { timelineId },
      data: {
        ...updates,
        lastSaved: new Date(),
      },
    });

    return {
      id: session.id,
      timelineId: session.timelineId,
      userId: session.userId,
      currentClipId: session.currentClipId || undefined,
      playheadPosition: session.playheadPosition,
      zoomLevel: session.zoomLevel,
      lastSaved: session.lastSaved,
      unsavedChanges: session.unsavedChanges,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    };
  } catch (error) {
    console.error('Error updating edit session:', error);
    throw error;
  }
}

/**
 * Get all regeneration requests for a timeline
 */
export async function getRegenerationRequests(timelineId: string): Promise<RegenerationRequest[]> {
  try {
    const requests = await prisma.regenerationRequest.findMany({
      where: { timelineId },
      orderBy: { createdAt: 'desc' },
    });

    return requests.map((req) => ({
      id: req.id,
      originalClipId: req.originalClipId,
      newClipId: req.newClipId || undefined,
      userId: req.userId,
      timelineId: req.timelineId,
      modificationNotes: req.modificationNotes,
      estimatedCost: req.estimatedCost,
      actualCost: req.actualCost || undefined,
      status: req.status as 'pending' | 'processing' | 'completed' | 'failed',
      providerJobId: req.providerJobId || undefined,
      errorMessage: req.errorMessage || undefined,
      createdAt: req.createdAt,
      completedAt: req.completedAt || undefined,
    }));
  } catch (error) {
    console.error('Error getting regeneration requests:', error);
    throw error;
  }
}

/**
 * Get all export jobs for a timeline
 */
export async function getExportJobs(timelineId: string): Promise<ExportJob[]> {
  try {
    const jobs = await prisma.exportJob.findMany({
      where: { timelineId },
      orderBy: { createdAt: 'desc' },
    });

    return jobs.map((job) => ({
      id: job.id,
      timelineId: job.timelineId,
      userId: job.userId,
      format: job.format as 'mp4' | 'webm' | 'both',
      quality: job.quality as 'high' | 'medium' | 'low',
      resolution: job.resolution,
      status: job.status as 'queued' | 'processing' | 'completed' | 'failed',
      progress: job.progress,
      mp4Url: job.mp4Url || undefined,
      webmUrl: job.webmUrl || undefined,
      mp4Size: job.mp4Size ? Number(job.mp4Size) : undefined,
      webmSize: job.webmSize ? Number(job.webmSize) : undefined,
      estimatedDuration: job.estimatedDuration || undefined,
      actualDuration: job.actualDuration || undefined,
      errorMessage: job.errorMessage || undefined,
      createdAt: job.createdAt,
      startedAt: job.startedAt || undefined,
      completedAt: job.completedAt || undefined,
    }));
  } catch (error) {
    console.error('Error getting export jobs:', error);
    throw error;
  }
}
