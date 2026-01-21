# Quickstart Guide: Video Editor for Storyboards

**Feature**: Video Editor
**Date**: 2025-10-17
**Purpose**: Developer guide for implementing the video editor feature

## Prerequisites

- Completed video generation system (storyboards with Sora/Veo integration)
- PostgreSQL database with Prisma ORM
- Redis for BullMQ
- Cloudflare R2 account and credentials
- FFmpeg installed on server (for export worker)

## Implementation Phases

### Phase 1a: Foundation (Days 1-2)

**Goal**: Set up R2 storage and timeline data model

1. **Install R2 SDK**:
```bash
npm install @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
```

2. **Add environment variables to `.env.local`**:
```env
R2_ACCOUNT_ID=your_cloudflare_account_id
R2_ACCESS_KEY_ID=your_r2_access_key
R2_SECRET_ACCESS_KEY=your_r2_secret_key
R2_BUCKET_NAME=ai-video-pro-videos
```

3. **Create R2 integration** (`lib/integrations/r2.ts`):
```typescript
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const r2Client = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
});

export async function uploadVideoToR2(key: string, file: Buffer): Promise<string> {
  await r2Client.send(new PutObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME,
    Key: key,
    Body: file,
    ContentType: 'video/mp4',
  }));
  return key;
}

export async function getSignedR2Url(key: string, expiresIn = 3600): Promise<string> {
  return await getSignedUrl(r2Client, new GetObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME,
    Key: key,
  }), { expiresIn });
}
```

4. **Run database migration** (`database/migrations/002_video_editor.sql`):
```bash
psql $DATABASE_URL < database/migrations/002_video_editor.sql
```

5. **Update Prisma schema**:
```bash
npx prisma db pull
npx prisma generate
```

6. **Verify setup**:
- Test R2 upload with a sample video file
- Verify signed URL generation works
- Confirm database tables created

### Phase 1b: Core Editing (Days 3-5)

**Goal**: Implement timeline UI with trim and reorder

1. **Create editor route** (`src/app/editor/[storyboardId]/page.tsx`):
```typescript
import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import VideoEditor from '@/components/VideoEditor';

export default async function EditorPage({
  params,
}: {
  params: { storyboardId: string };
}) {
  const session = await auth();
  if (!session?.user) redirect('/auth/signin');

  // Verify ownership
  const storyboard = await db.storyboard.findUnique({
    where: { id: params.storyboardId, userId: session.user.id },
  });
  if (!storyboard) redirect('/');

  // Load or create timeline
  let timeline = await db.timeline.findUnique({
    where: { storyboardId: params.storyboardId },
    include: { editSession: true },
  });

  if (!timeline) {
    timeline = await createTimelineFromStoryboard(params.storyboardId, session.user.id);
  }

  return <VideoEditor initialTimeline={timeline} />;
}
```

2. **Create VideoEditor component** (`src/app/components/VideoEditor.tsx`):
```typescript
'use client';
import { useState } from 'react';
import VideoPlayer from './VideoPlayer';
import Timeline from './Timeline';
import { Timeline as TimelineType } from '@/lib/types';

export default function VideoEditor({ initialTimeline }: { initialTimeline: TimelineType }) {
  const [timeline, setTimeline] = useState(initialTimeline);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);

  const handleClipSelect = (clipId: string) => {
    setSelectedClipId(clipId);
  };

  const handleClipTrim = async (clipId: string, trimStart: number, trimEnd: number) => {
    // Update timeline optimistically
    const updatedClips = timeline.clips.map(clip =>
      clip.id === clipId ? { ...clip, trimStart, trimEnd, duration: trimEnd - trimStart } : clip
    );
    setTimeline({ ...timeline, clips: updatedClips });

    // Persist to server
    await fetch('/api/editor/timeline', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ timelineId: timeline.id, clips: updatedClips }),
    });
  };

  const handleClipReorder = async (clipId: string, newPosition: number) => {
    // Reorder clips array
    const clip = timeline.clips.find(c => c.id === clipId);
    const otherClips = timeline.clips.filter(c => c.id !== clipId);
    otherClips.splice(newPosition, 0, clip!);
    const updatedClips = otherClips.map((c, i) => ({ ...c, position: i }));

    setTimeline({ ...timeline, clips: updatedClips });

    // Persist to server
    await fetch('/api/editor/timeline', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ timelineId: timeline.id, clips: updatedClips }),
    });
  };

  const selectedClip = timeline.clips.find(c => c.id === selectedClipId);

  return (
    <div className="editor-layout">
      <VideoPlayer clip={selectedClip} />
      <Timeline
        clips={timeline.clips}
        selectedClipId={selectedClipId}
        onClipSelect={handleClipSelect}
        onClipTrim={handleClipTrim}
        onClipReorder={handleClipReorder}
      />
    </div>
  );
}
```

3. **Create Timeline component** with @dnd-kit (`src/app/components/Timeline.tsx`):
```typescript
'use client';
import { DndContext, DragEndEvent } from '@dnd-kit/core';
import { SortableContext, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import TimelineClip from './TimelineClip';
import { TimelineClip as ClipType } from '@/lib/types';

export default function Timeline({
  clips,
  selectedClipId,
  onClipSelect,
  onClipTrim,
  onClipReorder,
}: {
  clips: ClipType[];
  selectedClipId: string | null;
  onClipSelect: (id: string) => void;
  onClipTrim: (id: string, start: number, end: number) => void;
  onClipReorder: (id: string, newPosition: number) => void;
}) {
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = clips.findIndex(c => c.id === active.id);
      const newIndex = clips.findIndex(c => c.id === over.id);
      onClipReorder(active.id as string, newIndex);
    }
  };

  return (
    <DndContext onDragEnd={handleDragEnd}>
      <div className="timeline-container">
        <SortableContext items={clips.map(c => c.id)} strategy={horizontalListSortingStrategy}>
          {clips.map(clip => (
            <TimelineClip
              key={clip.id}
              clip={clip}
              isSelected={clip.id === selectedClipId}
              onSelect={() => onClipSelect(clip.id)}
              onTrim={(start, end) => onClipTrim(clip.id, start, end)}
            />
          ))}
        </SortableContext>
      </div>
    </DndContext>
  );
}
```

4. **Test editing features**:
- Load editor with generated clips
- Trim clips using drag handles
- Reorder clips with drag-and-drop
- Verify timeline saves persist on refresh

### Phase 1c: Playback (Days 6-7)

**Goal**: Implement timeline playback with clip transitions

1. **Create timeline player** (`lib/video/timeline-player.ts`):
```typescript
export class TimelinePlayer {
  private videoElement: HTMLVideoElement;
  private clips: TimelineClip[];
  private currentClipIndex = 0;

  constructor(videoElement: HTMLVideoElement, clips: TimelineClip[]) {
    this.videoElement = videoElement;
    this.clips = clips;
  }

  async playTimeline() {
    for (let i = 0; i < this.clips.length; i++) {
      this.currentClipIndex = i;
      await this.playClip(this.clips[i]);
      await this.transitionDelay(150); // 150ms gap
    }
  }

  private playClip(clip: TimelineClip): Promise<void> {
    return new Promise((resolve, reject) => {
      this.videoElement.src = clip.videoUrl;
      this.videoElement.currentTime = clip.trimStart;
      this.videoElement.play();

      const checkTime = () => {
        if (this.videoElement.currentTime >= clip.trimEnd) {
          this.videoElement.pause();
          this.videoElement.removeEventListener('timeupdate', checkTime);
          resolve();
        }
      };

      this.videoElement.addEventListener('timeupdate', checkTime);
      this.videoElement.addEventListener('error', reject);
    });
  }

  private transitionDelay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  pause() {
    this.videoElement.pause();
  }
}
```

2. **Integrate into VideoPlayer component**:
```typescript
'use client';
import { useRef, useEffect } from 'react';
import { TimelinePlayer } from '@/lib/video/timeline-player';

export default function VideoPlayer({ clips }: { clips: TimelineClip[] }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<TimelinePlayer | null>(null);

  useEffect(() => {
    if (videoRef.current) {
      playerRef.current = new TimelinePlayer(videoRef.current, clips);
    }
  }, [clips]);

  const handlePlayTimeline = () => {
    playerRef.current?.playTimeline();
  };

  return (
    <div>
      <video ref={videoRef} controls />
      <button onClick={handlePlayTimeline}>Play Timeline</button>
    </div>
  );
}
```

3. **Test playback**:
- Play full timeline
- Verify 100-200ms transition gaps
- Test pause/resume functionality
- Verify seek to specific clip works

### Phase 2: Advanced Features (Days 8-12)

**Goal**: Export worker and clip regeneration

1. **Create export worker** (`workers/export-worker.ts`):
```typescript
import { Queue, Worker } from 'bullmq';
import { exec } from 'child_process';
import { promisify } from 'util';
import { uploadVideoToR2, getSignedR2Url } from '@/lib/integrations/r2';

const execAsync = promisify(exec);

const exportQueue = new Queue('video-export', {
  connection: { host: 'localhost', port: 6379 },
});

const exportWorker = new Worker('video-export', async (job) => {
  const { timelineId, clips, format, quality, resolution } = job.data;

  // Download clips from R2
  const clipFiles = await downloadClips(clips);

  // Build FFmpeg concat command
  const ffmpegCmd = buildConcatCommand(clipFiles, clips, format, quality, resolution);

  // Execute FFmpeg with progress tracking
  job.updateProgress(0);
  await execAsync(ffmpegCmd);
  job.updateProgress(50);

  // Upload result to R2
  const outputKey = `exports/${timelineId}-${Date.now()}.${format}`;
  await uploadVideoToR2(outputKey, await fs.promises.readFile(`/tmp/output.${format}`));
  job.updateProgress(90);

  // Generate signed URL
  const signedUrl = await getSignedR2Url(outputKey);
  job.updateProgress(100);

  return { url: signedUrl, key: outputKey };
}, {
  connection: { host: 'localhost', port: 6379 },
});
```

2. **Create export API** (`src/app/api/editor/export/route.ts`):
```typescript
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { exportQueue } from '@/workers/export-worker';

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) return new Response('Unauthorized', { status: 401 });

  const { timelineId, format, quality, resolution } = await req.json();

  // Verify ownership
  const timeline = await db.timeline.findUnique({
    where: { id: timelineId, userId: session.user.id },
  });
  if (!timeline) return new Response('Not found', { status: 404 });

  // Create export job
  const exportJob = await db.exportJob.create({
    data: {
      timelineId,
      userId: session.user.id,
      format,
      quality,
      resolution,
      status: 'queued',
    },
  });

  // Queue worker job
  await exportQueue.add('export', {
    exportJobId: exportJob.id,
    timelineId,
    clips: timeline.clips,
    format,
    quality,
    resolution,
  });

  return Response.json(exportJob, { status: 202 });
}
```

3. **Start export worker**:
```bash
npm run worker:build
npm run worker:start
```

## Testing Checklist

- [ ] R2 upload/download works
- [ ] Timeline creation from storyboard
- [ ] Clip trimming with visual feedback
- [ ] Clip reordering via drag-and-drop
- [ ] Timeline playback with transitions
- [ ] Export worker processes jobs
- [ ] Both MP4 and WebM formats export
- [ ] Regeneration requests create new clips
- [ ] Authorization prevents unauthorized access
- [ ] Signed URLs expire after 1 hour

## Common Issues

**Issue**: FFmpeg.wasm crashes with large videos
**Solution**: Process client-side trimming with small preview files, use server-side FFmpeg for final export

**Issue**: R2 signed URLs fail with CORS errors
**Solution**: Configure R2 bucket CORS policy:
```json
[
  {
    "AllowedOrigins": ["https://yourdomain.com"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3600
  }
]
```

**Issue**: Timeline playback has long gaps
**Solution**: Preload next clip video element while current clip plays

## Next Steps

After completing this implementation:
1. Run `/speckit.tasks` to generate implementation tasks
2. Implement tasks in priority order (US1 → US2 → US3 → US4 → US5)
3. Write tests for timeline logic, FFmpeg processing, R2 integration
4. Add error handling and retry logic for export failures
5. Optimize bundle size by lazy-loading FFmpeg.wasm
