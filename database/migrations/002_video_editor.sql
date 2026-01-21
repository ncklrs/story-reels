-- Migration 002: Video Editor
-- Creates tables for Timeline, EditSession, RegenerationRequest, and ExportJob

-- Timeline table: Stores edited sequence of clips with ordering and trim points
CREATE TABLE IF NOT EXISTS "Timeline" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "storyboardId" UUID NOT NULL UNIQUE,
  "userId" UUID NOT NULL,
  "clips" JSONB NOT NULL DEFAULT '[]',
  "totalDuration" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Note: Storyboard and User tables assumed to exist from previous migrations
-- Add foreign key constraints if tables exist
-- ALTER TABLE "Timeline" ADD CONSTRAINT "Timeline_storyboardId_fkey" FOREIGN KEY ("storyboardId") REFERENCES "Storyboard"("id") ON DELETE CASCADE;
-- ALTER TABLE "Timeline" ADD CONSTRAINT "Timeline_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;

CREATE INDEX "Timeline_userId_idx" ON "Timeline"("userId");
CREATE INDEX "Timeline_updatedAt_idx" ON "Timeline"("updatedAt");

-- EditSession table: Tracks user's current editing state
CREATE TABLE IF NOT EXISTS "EditSession" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "timelineId" UUID NOT NULL UNIQUE,
  "userId" UUID NOT NULL,
  "currentClipId" UUID,
  "playheadPosition" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "zoomLevel" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  "lastSaved" TIMESTAMP NOT NULL DEFAULT NOW(),
  "unsavedChanges" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT "EditSession_timelineId_fkey" FOREIGN KEY ("timelineId") REFERENCES "Timeline"("id") ON DELETE CASCADE
);

-- Note: Add userId foreign key if User table exists
-- ALTER TABLE "EditSession" ADD CONSTRAINT "EditSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;

CREATE INDEX "EditSession_userId_updatedAt_idx" ON "EditSession"("userId", "updatedAt");

-- RegenerationRequest table: Tracks clip regeneration requests
CREATE TABLE IF NOT EXISTS "RegenerationRequest" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "originalClipId" UUID NOT NULL,
  "newClipId" UUID,
  "userId" UUID NOT NULL,
  "timelineId" UUID NOT NULL,
  "modificationNotes" TEXT NOT NULL,
  "estimatedCost" DOUBLE PRECISION NOT NULL,
  "actualCost" DOUBLE PRECISION,
  "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
  "providerJobId" TEXT,
  "errorMessage" TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  "completedAt" TIMESTAMP,
  CONSTRAINT "RegenerationRequest_timelineId_fkey" FOREIGN KEY ("timelineId") REFERENCES "Timeline"("id") ON DELETE CASCADE
);

-- Note: Add foreign keys if VideoJob and User tables exist
-- ALTER TABLE "RegenerationRequest" ADD CONSTRAINT "RegenerationRequest_originalClipId_fkey" FOREIGN KEY ("originalClipId") REFERENCES "VideoJob"("id") ON DELETE CASCADE;
-- ALTER TABLE "RegenerationRequest" ADD CONSTRAINT "RegenerationRequest_newClipId_fkey" FOREIGN KEY ("newClipId") REFERENCES "VideoJob"("id") ON DELETE SET NULL;
-- ALTER TABLE "RegenerationRequest" ADD CONSTRAINT "RegenerationRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;

CREATE INDEX "RegenerationRequest_userId_createdAt_idx" ON "RegenerationRequest"("userId", "createdAt");
CREATE INDEX "RegenerationRequest_timelineId_idx" ON "RegenerationRequest"("timelineId");
CREATE INDEX "RegenerationRequest_status_createdAt_idx" ON "RegenerationRequest"("status", "createdAt");
CREATE INDEX "RegenerationRequest_originalClipId_idx" ON "RegenerationRequest"("originalClipId");

-- ExportJob table: Tracks video export operations
CREATE TABLE IF NOT EXISTS "ExportJob" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "timelineId" UUID NOT NULL,
  "userId" UUID NOT NULL,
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
  "completedAt" TIMESTAMP,
  CONSTRAINT "ExportJob_timelineId_fkey" FOREIGN KEY ("timelineId") REFERENCES "Timeline"("id") ON DELETE CASCADE
);

-- Note: Add userId foreign key if User table exists
-- ALTER TABLE "ExportJob" ADD CONSTRAINT "ExportJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;

CREATE INDEX "ExportJob_userId_createdAt_idx" ON "ExportJob"("userId", "createdAt" DESC);
CREATE INDEX "ExportJob_timelineId_createdAt_idx" ON "ExportJob"("timelineId", "createdAt" DESC);
CREATE INDEX "ExportJob_status_createdAt_idx" ON "ExportJob"("status", "createdAt");

-- Updated timestamp triggers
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
