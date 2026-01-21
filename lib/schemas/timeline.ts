/**
 * Zod schemas for Timeline API validation
 * Used in API routes to validate request bodies and ensure type safety
 */

import { z } from 'zod';

/**
 * TimelineClip schema for validation
 */
export const timelineClipSchema = z.object({
  id: z.string().uuid(),
  position: z.number().int().min(0),
  trimStart: z.number().min(0),
  trimEnd: z.number().min(0),
  duration: z.number().min(1), // Minimum 1 second
  sceneId: z.string().uuid(),
  videoUrl: z.string().url(),
}).refine((data) => data.trimEnd > data.trimStart, {
  message: 'trimEnd must be greater than trimStart',
});

/**
 * Timeline creation schema (POST /api/editor/timeline)
 */
export const createTimelineSchema = z.object({
  storyboardId: z.string().uuid(),
});

/**
 * Timeline update schema (PUT /api/editor/timeline)
 */
export const updateTimelineSchema = z.object({
  timelineId: z.string().uuid(),
  clips: z.array(timelineClipSchema),
  totalDuration: z.number().int().min(0), // milliseconds
});

/**
 * Timeline query schema (GET /api/editor/timeline)
 */
export const getTimelineSchema = z.object({
  storyboardId: z.string().uuid().optional(),
  timelineId: z.string().uuid().optional(),
}).refine((data) => data.storyboardId || data.timelineId, {
  message: 'Either storyboardId or timelineId must be provided',
});

/**
 * EditSession update schema
 */
export const updateEditSessionSchema = z.object({
  timelineId: z.string().uuid(),
  currentClipId: z.string().uuid().optional(),
  playheadPosition: z.number().min(0),
  zoomLevel: z.number().min(0.1).max(5.0),
  unsavedChanges: z.boolean(),
});

/**
 * Regeneration request schema (POST /api/editor/regenerate)
 */
export const createRegenerationRequestSchema = z.object({
  originalClipId: z.string().uuid(),
  timelineId: z.string().uuid(),
  modificationNotes: z.string().min(10).max(1000),
});

/**
 * Export job creation schema (POST /api/editor/export)
 */
export const createExportJobSchema = z.object({
  timelineId: z.string().uuid(),
  format: z.enum(['mp4', 'webm', 'both']),
  quality: z.enum(['high', 'medium', 'low']),
  resolution: z.string().regex(/^\d+x\d+$/, {
    message: 'Resolution must be in format WIDTHxHEIGHT (e.g., 1920x1080)',
  }),
});

/**
 * Export job status query schema (GET /api/editor/export/[jobId])
 */
export const getExportJobSchema = z.object({
  jobId: z.string().uuid(),
});

/**
 * Regeneration status query schema (GET /api/editor/regenerate/[requestId])
 */
export const getRegenerationStatusSchema = z.object({
  requestId: z.string().uuid(),
});

/**
 * Type exports for use in API routes
 */
export type TimelineClipInput = z.infer<typeof timelineClipSchema>;
export type CreateTimelineInput = z.infer<typeof createTimelineSchema>;
export type UpdateTimelineInput = z.infer<typeof updateTimelineSchema>;
export type GetTimelineInput = z.infer<typeof getTimelineSchema>;
export type UpdateEditSessionInput = z.infer<typeof updateEditSessionSchema>;
export type CreateRegenerationRequestInput = z.infer<typeof createRegenerationRequestSchema>;
export type CreateExportJobInput = z.infer<typeof createExportJobSchema>;
export type GetExportJobInput = z.infer<typeof getExportJobSchema>;
export type GetRegenerationStatusInput = z.infer<typeof getRegenerationStatusSchema>;
