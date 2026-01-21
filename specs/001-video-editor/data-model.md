# Data Model: Video Editor for Storyboards

**Feature**: Video Editor
**Date**: 2025-10-17
**Purpose**: Database schema and entity relationships for video editing functionality

## Overview

The video editor data model extends the existing storyboard schema with timeline editing, session management, export tracking, and regeneration history. All entities are designed for PostgreSQL with Prisma ORM.

## Entity Definitions

### Timeline

Represents the edited sequence of clips with trim points, ordering, and metadata.

**Fields**:
- `id`: UUID, primary key
- `storyboardId`: UUID, foreign key to Storyboard (one-to-one relationship)
- `userId`: UUID, foreign key to User (ownership)
- `clips`: TimelineClip[], array of clip configurations (see below)
- `totalDuration`: Integer (milliseconds), computed from all clip durations
- `createdAt`: Timestamp
- `updatedAt`: Timestamp

**Relationships**:
- Belongs to one Storyboard
- Belongs to one User (owner)
- Has many TimelineClips (embedded/JSON)
- Has one EditSession (current state)
- Has many ExportJobs

**Indexes**:
- `storyboardId` (unique - one timeline per storyboard)
- `userId` (for user's timeline list)
- `updatedAt` (for recent edits query)

**Validation Rules**:
- `clips` array must not be empty
- Total duration must match sum of clip durations
- All clip IDs must reference existing video jobs

---

### TimelineClip (Embedded)

Individual clip configuration within a timeline (stored as JSONB in Timeline.clips).

**Fields**:
- `id`: UUID, references VideoJob.id
- `position`: Integer, zero-based index in timeline (0, 1, 2...)
- `trimStart`: Float (seconds), where clip playback begins (0 = start of video)
- `trimEnd`: Float (seconds), where clip playback ends
- `duration`: Float (seconds), computed as `trimEnd - trimStart`
- `sceneId`: UUID, original scene from storyboard
- `videoUrl`: String, signed R2 URL (ephemeral, regenerated on load)

**Validation Rules**:
- `trimStart` >= 0
- `trimEnd` > `trimStart`
- `duration` >= 1.0 (minimum 1 second clip)
- `trimEnd` <= video's actual duration
- `position` must be unique within timeline

**Note**: This is not a separate database table - it's stored as JSONB within the Timeline entity.

---

### EditSession

Tracks the user's current editing state for resuming work.

**Fields**:
- `id`: UUID, primary key
- `timelineId`: UUID, foreign key to Timeline (one-to-one)
- `userId`: UUID, foreign key to User
- `currentClipId`: UUID | null, clip currently selected in UI
- `playheadPosition`: Float (seconds), playhead position in timeline
- `zoomLevel`: Float (0.1 to 5.0), timeline zoom state
- `lastSaved`: Timestamp, when timeline was last persisted
- `unsavedChanges`: Boolean, whether edits exist since lastSaved
- `createdAt`: Timestamp
- `updatedAt`: Timestamp

**Relationships**:
- Belongs to one Timeline
- Belongs to one User

**Indexes**:
- `timelineId` (unique)
- `userId, updatedAt` (for user's recent sessions)

**Validation Rules**:
- `zoomLevel` must be between 0.1 and 5.0
- `playheadPosition` >= 0
- `playheadPosition` <= timeline.totalDuration

---

### RegenerationRequest

Tracks clip regeneration requests with modification notes and status.

**Fields**:
- `id`: UUID, primary key
- `originalClipId`: UUID, foreign key to VideoJob (clip being regenerated)
- `newClipId`: UUID | null, foreign key to VideoJob (regenerated clip, null until complete)
- `userId`: UUID, foreign key to User (who requested regeneration)
- `timelineId`: UUID, foreign key to Timeline
- `modificationNotes`: Text, user's description of desired changes
- `estimatedCost`: Float (USD), calculated before confirmation
- `actualCost`: Float (USD) | null, actual cost after completion
- `status`: Enum (pending, processing, completed, failed)
- `providerJobId`: String | null, Sora/Veo job ID for tracking
- `errorMessage`: Text | null, if failed
- `createdAt`: Timestamp
- `completedAt`: Timestamp | null

**Relationships**:
- References original VideoJob (originalClipId)
- References new VideoJob when complete (newClipId)
- Belongs to User
- Belongs to Timeline

**Indexes**:
- `userId, createdAt` (for user's regeneration history)
- `timelineId` (all regenerations for a timeline)
- `status, createdAt` (for processing queue)
- `originalClipId` (regeneration history for a clip)

**Validation Rules**:
- `modificationNotes` must be 10-1000 characters
- `estimatedCost` > 0
- `status` transitions: pending → processing → (completed | failed)
- `newClipId` must be null when status is pending/processing
- `newClipId` must be set when status is completed

---

### ExportJob

Tracks video export operations with status and output files.

**Fields**:
- `id`: UUID, primary key
- `timelineId`: UUID, foreign key to Timeline
- `userId`: UUID, foreign key to User
- `format`: Enum (mp4, webm, both), requested export format(s)
- `quality`: Enum (high, medium, low), video quality setting
- `resolution`: String (e.g., "1920x1080", "1280x720"), output resolution
- `status`: Enum (queued, processing, completed, failed)
- `progress`: Integer (0-100), completion percentage
- `mp4Url`: String | null, R2 URL for MP4 output
- `webmUrl`: String | null, R2 URL for WebM output
- `mp4Size`: Integer | null, file size in bytes
- `webmSize`: Integer | null, file size in bytes
- `estimatedDuration`: Integer (seconds), expected processing time
- `actualDuration`: Integer (seconds) | null, actual processing time
- `errorMessage`: Text | null, if failed
- `createdAt`: Timestamp (job submission time)
- `startedAt`: Timestamp | null (processing began)
- `completedAt`: Timestamp | null

**Relationships**:
- Belongs to Timeline
- Belongs to User

**Indexes**:
- `userId, createdAt DESC` (user's export history)
- `timelineId, createdAt DESC` (exports for timeline)
- `status, createdAt` (processing queue)

**Validation Rules**:
- `quality` must be one of: high, medium, low
- `resolution` must match pattern: `\d+x\d+`
- `progress` must be 0-100
- `status` transitions: queued → processing → (completed | failed)
- When status is completed: mp4Url and/or webmUrl must be set based on format
- When format is "both": both mp4Url and webmUrl must be set on completion

---

## Relationships Diagram

```
User
  ├─ has many Storyboards
  ├─ has many Timelines
  ├─ has many EditSessions
  ├─ has many RegenerationRequests
  └─ has many ExportJobs

Storyboard
  ├─ has one Timeline
  └─ has many VideoJobs (scenes)

Timeline
  ├─ belongs to Storyboard
  ├─ belongs to User
  ├─ has one EditSession
  ├─ has many ExportJobs
  ├─ has many RegenerationRequests
  └─ embeds many TimelineClips (JSONB)

VideoJob (existing entity)
  ├─ belongs to Storyboard
  ├─ referenced by TimelineClip.id
  └─ referenced by RegenerationRequest (originalClipId, newClipId)

EditSession
  ├─ belongs to Timeline (one-to-one)
  └─ belongs to User

RegenerationRequest
  ├─ belongs to User
  ├─ belongs to Timeline
  ├─ references VideoJob (originalClipId)
  └─ references VideoJob (newClipId)

ExportJob
  ├─ belongs to Timeline
  └─ belongs to User
```

## Database Migration Strategy

### Migration: 002_video_editor.sql

**New Tables**:
1. `Timeline` - stores timeline metadata and clip array
2. `EditSession` - stores editing state
3. `RegenerationRequest` - tracks clip regeneration
4. `ExportJob` - tracks video exports

**Schema Changes**:
```sql
-- Timeline table
CREATE TABLE "Timeline" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "storyboardId" UUID NOT NULL UNIQUE REFERENCES "Storyboard"("id") ON DELETE CASCADE,
  "userId" UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "clips" JSONB NOT NULL DEFAULT '[]',
  "totalDuration" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX "Timeline_userId_idx" ON "Timeline"("userId");
CREATE INDEX "Timeline_updatedAt_idx" ON "Timeline"("updatedAt");

-- EditSession table
CREATE TABLE "EditSession" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "timelineId" UUID NOT NULL UNIQUE REFERENCES "Timeline"("id") ON DELETE CASCADE,
  "userId" UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "currentClipId" UUID,
  "playheadPosition" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "zoomLevel" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  "lastSaved" TIMESTAMP NOT NULL DEFAULT NOW(),
  "unsavedChanges" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX "EditSession_userId_updatedAt_idx" ON "EditSession"("userId", "updatedAt");

-- RegenerationRequest table
CREATE TABLE "RegenerationRequest" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "originalClipId" UUID NOT NULL REFERENCES "VideoJob"("id") ON DELETE CASCADE,
  "newClipId" UUID REFERENCES "VideoJob"("id") ON DELETE SET NULL,
  "userId" UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "timelineId" UUID NOT NULL REFERENCES "Timeline"("id") ON DELETE CASCADE,
  "modificationNotes" TEXT NOT NULL,
  "estimatedCost" DOUBLE PRECISION NOT NULL,
  "actualCost" DOUBLE PRECISION,
  "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
  "providerJobId" TEXT,
  "errorMessage" TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  "completedAt" TIMESTAMP
);

CREATE INDEX "RegenerationRequest_userId_createdAt_idx" ON "RegenerationRequest"("userId", "createdAt");
CREATE INDEX "RegenerationRequest_timelineId_idx" ON "RegenerationRequest"("timelineId");
CREATE INDEX "RegenerationRequest_status_createdAt_idx" ON "RegenerationRequest"("status", "createdAt");
CREATE INDEX "RegenerationRequest_originalClipId_idx" ON "RegenerationRequest"("originalClipId");

-- ExportJob table
CREATE TABLE "ExportJob" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "timelineId" UUID NOT NULL REFERENCES "Timeline"("id") ON DELETE CASCADE,
  "userId" UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "format" VARCHAR(20) NOT NULL,
  "quality" VARCHAR(20) NOT NULL,
  "resolution" VARCHAR(20) NOT NULL,
  "status" VARCHAR(20) NOT NULL DEFAULT 'queued',
  "progress" INTEGER NOT NULL DEFAULT 0,
  "mp4Url" TEXT,
  "webmUrl" TEXT,
  "mp4Size" BIGINT,
  "webmSize" BIGINT,
  "estimatedDuration" INTEGER,
  "actualDuration" INTEGER,
  "errorMessage" TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  "startedAt" TIMESTAMP,
  "completedAt" TIMESTAMP
);

CREATE INDEX "ExportJob_userId_createdAt_idx" ON "ExportJob"("userId", "createdAt" DESC);
CREATE INDEX "ExportJob_timelineId_createdAt_idx" ON "ExportJob"("timelineId", "createdAt" DESC);
CREATE INDEX "ExportJob_status_createdAt_idx" ON "ExportJob"("status", "createdAt");

-- Add updated_at triggers for Timeline and EditSession
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW."updatedAt" = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_timeline_updated_at BEFORE UPDATE ON "Timeline"
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_edit_session_updated_at BEFORE UPDATE ON "EditSession"
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

## Query Patterns

### Common Queries

**Load timeline for editor**:
```sql
SELECT t.*, es.*
FROM "Timeline" t
LEFT JOIN "EditSession" es ON es."timelineId" = t.id
WHERE t."storyboardId" = $1 AND t."userId" = $2;
```

**Get user's recent timelines**:
```sql
SELECT t.*, s."name" as "storyboardName"
FROM "Timeline" t
JOIN "Storyboard" s ON s.id = t."storyboardId"
WHERE t."userId" = $1
ORDER BY t."updatedAt" DESC
LIMIT 10;
```

**Get pending export jobs** (for worker):
```sql
SELECT *
FROM "ExportJob"
WHERE "status" = 'queued'
ORDER BY "createdAt" ASC
LIMIT 10
FOR UPDATE SKIP LOCKED;
```

**Get clip regeneration history**:
```sql
SELECT *
FROM "RegenerationRequest"
WHERE "originalClipId" = $1
ORDER BY "createdAt" DESC;
```

## Data Integrity Rules

1. **Timeline-Storyboard Relationship**: One timeline per storyboard (enforced by unique constraint on storyboardId)
2. **Clip References**: All clip IDs in Timeline.clips must reference existing VideoJobs (enforced at application level)
3. **Ownership**: User must own storyboard to create/edit timeline (enforced in API authorization)
4. **Trim Validation**: Clip trim ranges must be valid (application-level validation before save)
5. **Export Format**: When format is "both", both MP4 and WebM URLs must be present on completion
6. **Status Transitions**: Export/regeneration status must follow valid state machine (application-level enforcement)

## Performance Considerations

- **JSONB Indexing**: Timeline.clips stored as JSONB for flexible querying, consider GIN index if searching clip contents
- **Signed URLs**: VideoURLs in TimelineClip are ephemeral (1-hour expiration), regenerated on each timeline load
- **Cascade Deletes**: Timeline deletion cascades to EditSession, ExportJob, RegenerationRequest (foreign key constraints)
- **Query Optimization**: Indexes on userId + createdAt/updatedAt for efficient user history queries
- **Export Queue**: `FOR UPDATE SKIP LOCKED` prevents race conditions in worker job selection
