/**
 * Ownership verification middleware for video editor routes
 * Ensures users can only access/modify their own timelines, storyboards, and related resources
 */

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getUserIdFromSession } from '@/lib/auth';

/**
 * Verify user owns the storyboard
 * @param storyboardId - ID of the storyboard to verify
 * @param userId - ID of the user to verify ownership for (if not provided, gets from session)
 * @returns true if user owns storyboard, false otherwise
 */
export async function verifyStoryboardOwnership(
  storyboardId: string,
  userId?: string
): Promise<boolean> {
  try {
    const ownerId = userId || await getUserIdFromSession();

    if (!ownerId) {
      return false;
    }

    const storyboard = await prisma.storyboard.findUnique({
      where: { id: storyboardId },
      select: { userId: true },
    });

    if (!storyboard) {
      return false;
    }

    return storyboard.userId === ownerId;
  } catch (error) {
    console.error('Error verifying storyboard ownership:', error);
    return false;
  }
}

/**
 * Verify user owns the timeline
 * @param timelineId - ID of the timeline to verify
 * @param userId - ID of the user to verify ownership for (if not provided, gets from session)
 * @returns true if user owns timeline, false otherwise
 */
export async function verifyTimelineOwnership(
  timelineId: string,
  userId?: string
): Promise<boolean> {
  try {
    const ownerId = userId || await getUserIdFromSession();

    if (!ownerId) {
      return false;
    }

    const timeline = await prisma.timeline.findUnique({
      where: { id: timelineId },
      select: { userId: true },
    });

    if (!timeline) {
      return false;
    }

    return timeline.userId === ownerId;
  } catch (error) {
    console.error('Error verifying timeline ownership:', error);
    return false;
  }
}

/**
 * Verify user owns the regeneration request
 * @param requestId - ID of the regeneration request to verify
 * @param userId - ID of the user to verify ownership for (if not provided, gets from session)
 * @returns true if user owns request, false otherwise
 */
export async function verifyRegenerationRequestOwnership(
  requestId: string,
  userId?: string
): Promise<boolean> {
  try {
    const ownerId = userId || await getUserIdFromSession();

    if (!ownerId) {
      return false;
    }

    const request = await prisma.regenerationRequest.findUnique({
      where: { id: requestId },
      select: { userId: true },
    });

    if (!request) {
      return false;
    }

    return request.userId === ownerId;
  } catch (error) {
    console.error('Error verifying regeneration request ownership:', error);
    return false;
  }
}

/**
 * Verify user owns the export job
 * @param jobId - ID of the export job to verify
 * @param userId - ID of the user to verify ownership for (if not provided, gets from session)
 * @returns true if user owns job, false otherwise
 */
export async function verifyExportJobOwnership(
  jobId: string,
  userId?: string
): Promise<boolean> {
  try {
    const ownerId = userId || await getUserIdFromSession();

    if (!ownerId) {
      return false;
    }

    const job = await prisma.exportJob.findUnique({
      where: { id: jobId },
      select: { userId: true },
    });

    if (!job) {
      return false;
    }

    return job.userId === ownerId;
  } catch (error) {
    console.error('Error verifying export job ownership:', error);
    return false;
  }
}

/**
 * Helper to return a 401 Unauthorized response
 */
export function unauthorizedResponse(message: string = 'Unauthorized access') {
  return NextResponse.json(
    { error: message },
    { status: 401 }
  );
}

/**
 * Helper to return a 404 Not Found response
 */
export function notFoundResponse(resource: string = 'Resource') {
  return NextResponse.json(
    { error: `${resource} not found` },
    { status: 404 }
  );
}

/**
 * Helper to return a 403 Forbidden response
 */
export function forbiddenResponse(message: string = 'You do not have permission to access this resource') {
  return NextResponse.json(
    { error: message },
    { status: 403 }
  );
}

/**
 * Middleware wrapper for API routes that require storyboard ownership
 * Usage in API route:
 *
 * const userId = await getUserIdFromSession();
 * if (!userId) return unauthorizedResponse();
 *
 * const hasAccess = await verifyStoryboardOwnership(storyboardId, userId);
 * if (!hasAccess) return forbiddenResponse();
 */
export async function requireStoryboardOwnership(
  storyboardId: string
): Promise<NextResponse | null> {
  const userId = await getUserIdFromSession();

  if (!userId) {
    return unauthorizedResponse('Authentication required');
  }

  const hasAccess = await verifyStoryboardOwnership(storyboardId, userId);

  if (!hasAccess) {
    return forbiddenResponse('You do not have permission to access this storyboard');
  }

  return null; // null means authorized, continue
}

/**
 * Middleware wrapper for API routes that require timeline ownership
 */
export async function requireTimelineOwnership(
  timelineId: string
): Promise<NextResponse | null> {
  const userId = await getUserIdFromSession();

  if (!userId) {
    return unauthorizedResponse('Authentication required');
  }

  const hasAccess = await verifyTimelineOwnership(timelineId, userId);

  if (!hasAccess) {
    return forbiddenResponse('You do not have permission to access this timeline');
  }

  return null; // null means authorized, continue
}

/**
 * Middleware wrapper for API routes that require export job ownership
 */
export async function requireExportJobOwnership(
  jobId: string
): Promise<NextResponse | null> {
  const userId = await getUserIdFromSession();

  if (!userId) {
    return unauthorizedResponse('Authentication required');
  }

  const hasAccess = await verifyExportJobOwnership(jobId, userId);

  if (!hasAccess) {
    return forbiddenResponse('You do not have permission to access this export job');
  }

  return null; // null means authorized, continue
}

/**
 * Middleware wrapper for API routes that require regeneration request ownership
 */
export async function requireRegenerationRequestOwnership(
  requestId: string
): Promise<NextResponse | null> {
  const userId = await getUserIdFromSession();

  if (!userId) {
    return unauthorizedResponse('Authentication required');
  }

  const hasAccess = await verifyRegenerationRequestOwnership(requestId, userId);

  if (!hasAccess) {
    return forbiddenResponse('You do not have permission to access this regeneration request');
  }

  return null; // null means authorized, continue
}
