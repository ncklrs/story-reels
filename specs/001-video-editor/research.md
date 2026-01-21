# Research: Video Editor for Storyboards

**Feature**: Video Editor
**Date**: 2025-10-17
**Purpose**: Technology selection and best practices research for video editing implementation

## Research Areas

### 1. Browser-Based Video Processing (@ffmpeg/ffmpeg)

**Decision**: Use @ffmpeg/ffmpeg v0.12.x with WebAssembly for client-side video trimming and preview

**Rationale**:
- Already included in project dependencies (`package.json` shows `@ffmpeg/ffmpeg: ^0.12.10`)
- Enables client-side video processing without server upload/download overhead
- Supports both MP4 (H.264) and WebM format requirements
- Reduces server load by processing video in the browser
- Provides precise frame-level trimming control
- WASM-based execution offers near-native performance in modern browsers

**Alternatives Considered**:
- **Server-side FFmpeg**: Rejected - requires uploading full videos for every trim operation (slow, bandwidth-heavy)
- **MediaRecorder API**: Rejected - limited codec support, no frame-accurate trimming
- **Video.js + plugins**: Rejected - focused on playback only, no editing capabilities
- **Remote video processing services (AWS MediaConvert, Cloudinary)**: Rejected - adds external dependency and costs

**Implementation Notes**:
- Use SharedArrayBuffer for better performance (requires CORS headers: `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`)
- Load FFmpeg core lazily only when user enters editor (reduce initial bundle size)
- Show progress callbacks for operations taking >2 seconds
- Cache FFmpeg instance per session to avoid re-initialization overhead

**Resources**:
- Official docs: https://github.com/ffmpegwasm/ffmpeg.wasm
- Browser compatibility: Chrome 87+, Firefox 89+, Safari 15+ (all support WASM)

---

### 2. Drag-and-Drop Timeline Management (@dnd-kit)

**Decision**: Use @dnd-kit/core + @dnd-kit/sortable for timeline clip reordering

**Rationale**:
- Already included in project dependencies (`package.json` shows `@dnd-kit/core: ^6.1.0`, `@dnd-kit/sortable: ^8.0.0`)
- React 19 compatible (confirmed working in existing codebase)
- Accessibility-first design (keyboard navigation, screen reader support)
- Touch-friendly for tablet users
- Supports complex drag constraints (prevent dropping outside timeline, snap to grid)
- Excellent TypeScript support with full type inference

**Alternatives Considered**:
- **react-beautiful-dnd**: Rejected - development paused, not optimized for React 19
- **react-dnd**: Rejected - more complex API, older API patterns
- **Native HTML5 drag-and-drop**: Rejected - poor mobile support, inconsistent browser behavior
- **Framer Motion drag**: Rejected - animation-focused, lacks sortable list primitives

**Implementation Pattern**:
```typescript
// Timeline with sortable clips
<DndContext onDragEnd={handleDragEnd}>
  <SortableContext items={clips} strategy={horizontalListSortingStrategy}>
    {clips.map(clip => (
      <TimelineClip key={clip.id} clip={clip} />
    ))}
  </SortableContext>
</DndContext>
```

**Resources**:
- Official docs: https://docs.dndkit.com/
- Sortable preset: https://docs.dndkit.com/presets/sortable

---

### 3. Cloudflare R2 Storage Integration

**Decision**: Use @cloudflare/workers-sdk with S3-compatible API via `@aws-sdk/client-s3`

**Rationale**:
- R2 provides S3-compatible API (use existing S3 SDKs)
- No egress fees (significant cost savings vs S3 or Vercel Blob for video files)
- Excellent performance for video streaming
- Presigned URL support for secure, time-limited access
- Class R2 compliance for data durability (99.999999999%)

**Alternatives Considered**:
- **Keep Vercel Blob**: Rejected - high egress costs for video streaming, user requested R2 migration
- **AWS S3**: Rejected - egress fees make it expensive for video delivery
- **Cloudflare Stream**: Rejected - overkill for our use case, more expensive, requires video processing setup

**Implementation Approach**:
```typescript
// lib/integrations/r2.ts
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const r2Client = new S3Client({
  region: 'auto',
  endpoint: `https://${ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
  },
});

// Generate 1-hour presigned URL for video access
const signedUrl = await getSignedUrl(r2Client, new GetObjectCommand({
  Bucket: R2_BUCKET_NAME,
  Key: videoKey,
}), { expiresIn: 3600 });
```

**Environment Variables Required**:
```
R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET_NAME=...
R2_PUBLIC_DOMAIN=... (optional, for public URLs)
```

**Resources**:
- R2 docs: https://developers.cloudflare.com/r2/
- S3 SDK compatibility: https://developers.cloudflare.com/r2/api/s3/api/

---

### 4. Video Export Processing Strategy

**Decision**: Server-side export processing using BullMQ worker + FFmpeg binary

**Rationale**:
- Browser FFmpeg.wasm has memory limits (~2GB in Chrome), insufficient for concatenating 20+ clips
- Server-side FFmpeg provides unlimited processing power and memory
- BullMQ already integrated in project for video generation jobs (consistent pattern)
- Allows background processing while user continues editing
- Can leverage server CPU/GPU acceleration for faster exports
- Supports batch export job management

**Alternatives Considered**:
- **Client-side export only**: Rejected - browser memory limits, poor user experience for large timelines
- **Serverless functions (Vercel)**: Rejected - 10s timeout limit insufficient for multi-minute exports
- **Third-party video APIs (Mux, Cloudinary)**: Rejected - adds external costs and dependencies

**Export Worker Architecture**:
```typescript
// workers/export-worker.ts
exportQueue.process(async (job) => {
  const { timelineId, clips, format } = job.data;

  // 1. Download clips from R2 to temp directory
  // 2. Generate FFmpeg concat command with trim filters
  // 3. Execute FFmpeg with progress callbacks
  // 4. Upload result to R2
  // 5. Update export job status in database
  // 6. Clean up temp files

  job.progress(100);
  return { exportUrl: signedR2Url };
});
```

**FFmpeg Concat Command Pattern**:
```bash
ffmpeg -i clip1.mp4 -i clip2.mp4 -i clip3.mp4 \
  -filter_complex "\
    [0:v]trim=start=2:end=8,setpts=PTS-STARTPTS[v0]; \
    [1:v]trim=start=0:end=5,setpts=PTS-STARTPTS[v1]; \
    [2:v]trim=start=1:end=10,setpts=PTS-STARTPTS[v2]; \
    [v0][0:a][v1][1:a][v2][2:a]concat=n=3:v=1:a=1[outv][outa]" \
  -map "[outv]" -map "[outa]" output.mp4
```

**Resources**:
- FFmpeg concat guide: https://trac.ffmpeg.org/wiki/Concatenate
- BullMQ patterns: https://docs.bullmq.io/patterns/process-step-jobs

---

### 5. Timeline State Management

**Decision**: React Server Components + Optimistic UI updates with database persistence

**Rationale**:
- Aligns with Next.js 15 App Router patterns (already used in project)
- Server Components reduce client bundle size
- Optimistic updates provide instant feedback (meet <100ms UI interaction requirement)
- Database persistence ensures data integrity and prevents loss on browser crashes
- Enables real-time collaboration in future (multiple users editing same storyboard)

**State Architecture**:
```typescript
// Server Component: src/app/editor/[storyboardId]/page.tsx
async function EditorPage({ params }: { params: { storyboardId: string } }) {
  const timeline = await db.getTimeline(params.storyboardId);
  return <VideoEditor initialTimeline={timeline} />;
}

// Client Component: src/app/components/VideoEditor.tsx
'use client';
function VideoEditor({ initialTimeline }) {
  const [timeline, setTimeline] = useState(initialTimeline);

  const updateTimeline = useOptimistic(
    timeline,
    async (currentTimeline, update) => {
      // Update UI immediately (optimistic)
      const newTimeline = { ...currentTimeline, ...update };

      // Persist to server in background
      await fetch('/api/editor/timeline', {
        method: 'PUT',
        body: JSON.stringify(newTimeline),
      });

      return newTimeline;
    }
  );
}
```

**Alternatives Considered**:
- **LocalStorage only**: Rejected - data loss on browser crash, no multi-device sync
- **Redux/Zustand**: Rejected - overkill for feature-specific state, adds bundle size
- **React Query**: Rejected - optimistic updates more straightforward with built-in React hooks

**Resources**:
- React 19 optimistic updates: https://react.dev/reference/react/useOptimistic
- Next.js data fetching: https://nextjs.org/docs/app/building-your-application/data-fetching

---

### 6. Video Format Strategy (MP4 + WebM)

**Decision**: Primary format MP4 (H.264), secondary format WebM (VP9) for web optimization

**Rationale**:
- MP4 (H.264): Universal compatibility (all browsers, all devices, all platforms)
- WebM (VP9): Better compression for web (20-30% smaller files), royalty-free codec
- Generate both formats during export, let browser choose best based on support
- Store both in R2, serve via `<video>` element with multiple `<source>` tags

**Browser Support Matrix**:
| Format | Chrome | Firefox | Safari | Edge |
|--------|--------|---------|--------|------|
| MP4    | ✅     | ✅      | ✅     | ✅   |
| WebM   | ✅     | ✅      | ⚠️ 14.1+ | ✅   |

**HTML5 Video Pattern**:
```tsx
<video controls>
  <source src={webmUrl} type="video/webm" />
  <source src={mp4Url} type="video/mp4" />
  Your browser does not support video playback.
</video>
```

**Export Worker Dual-Format Strategy**:
```typescript
// Generate both formats in parallel
await Promise.all([
  ffmpeg.exec(['-i', 'input.mp4', '-c:v', 'libx264', 'output.mp4']),
  ffmpeg.exec(['-i', 'input.mp4', '-c:v', 'libvpx-vp9', 'output.webm']),
]);
```

**Alternatives Considered**:
- **MP4 only**: Rejected - misses web optimization opportunity
- **WebM only**: Rejected - poor Safari compatibility (16% market share)
- **AV1 codec**: Rejected - limited Safari support, slower encoding

**Resources**:
- Codec comparison: https://caniuse.com/webm
- FFmpeg WebM guide: https://trac.ffmpeg.org/wiki/Encode/VP9

---

### 7. Timeline Playback Synchronization

**Decision**: HTML5 `<video>` element with manual playlist management via JavaScript

**Rationale**:
- Native browser video decoder (hardware accelerated, battery efficient)
- Manual control allows 100-200ms transition gap requirement
- `ended` event triggers next clip load (sequential playback)
- Precise seeking to specific timeline positions
- Progress tracking via `timeupdate` event

**Playback Controller Pattern**:
```typescript
class TimelinePlayer {
  private currentClipIndex = 0;
  private videoElement: HTMLVideoElement;

  async playTimeline(clips: Clip[]) {
    for (const clip of clips) {
      await this.playClip(clip);
      await this.transitionDelay(150); // 150ms gap
    }
  }

  private playClip(clip: Clip): Promise<void> {
    return new Promise((resolve) => {
      this.videoElement.src = clip.signedUrl;
      this.videoElement.currentTime = clip.trimStart;
      this.videoElement.play();

      this.videoElement.addEventListener('timeupdate', () => {
        if (this.videoElement.currentTime >= clip.trimEnd) {
          this.videoElement.pause();
          resolve();
        }
      });
    });
  }
}
```

**Alternatives Considered**:
- **MSE (Media Source Extensions)**: Rejected - complex API, requires remuxing videos
- **HLS.js**: Rejected - requires generating HLS manifests, overkill for our use case
- **video.js**: Rejected - adds 240KB bundle, native API sufficient

**Resources**:
- HTMLMediaElement API: https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement
- Video event reference: https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement#events

---

## Summary of Technology Decisions

| Component | Technology | Justification |
|-----------|------------|---------------|
| Video Processing (browser) | @ffmpeg/ffmpeg v0.12 | Already in deps, WASM performance, client-side trimming |
| Video Processing (server) | FFmpeg binary + BullMQ | Unlimited memory, background jobs, consistent pattern |
| Drag & Drop | @dnd-kit v6/8 | Already in deps, React 19 compatible, accessible |
| Storage | Cloudflare R2 (S3 API) | No egress fees, S3 compatible, user requested |
| State Management | React Server Components + Optimistic UI | Next.js 15 pattern, instant feedback, DB persistence |
| Video Formats | MP4 (primary) + WebM (secondary) | Universal compatibility + web optimization |
| Timeline Playback | Native HTML5 Video | Hardware accelerated, manual control, precise seeking |

## Implementation Priorities

1. **Phase 1a** (Foundation): R2 integration, timeline data model, basic editor UI
2. **Phase 1b** (Core Editing): Client-side FFmpeg trimming, drag-and-drop reordering, video player
3. **Phase 1c** (Playback): Timeline playback controller, clip transitions, progress tracking
4. **Phase 2** (Advanced): Export worker, dual-format encoding, regeneration integration
5. **Phase 3** (Polish): Error handling, progress indicators, performance optimization

## Open Questions (None)

All technical decisions resolved. Ready to proceed to Phase 1 (Data Model & Contracts).
