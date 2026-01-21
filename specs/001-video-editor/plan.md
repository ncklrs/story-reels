# Implementation Plan: Video Editor for Storyboards

**Branch**: `001-video-editor` | **Date**: 2025-10-17 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/001-video-editor/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/commands/plan.md` for the execution workflow.

## Summary

Build a comprehensive video editor interface for storyboards that enables users to review, trim, rearrange, and export AI-generated video clips. The editor features a professional layout with video player above and timeline below, supporting real-time editing, clip regeneration with cost tracking, and multi-format export (MP4 + WebM) with Cloudflare R2 storage integration.

## Technical Context

**Language/Version**: TypeScript 5, React 19.1.0, Next.js 15.5.5
**Primary Dependencies**: @ffmpeg/ffmpeg (browser video processing), @dnd-kit (drag-and-drop), Cloudflare R2 SDK (storage), BullMQ (job queue)
**Storage**: PostgreSQL (Prisma ORM) for timeline/edit session persistence, Cloudflare R2 for video file storage
**Testing**: Vitest with React Testing Library
**Target Platform**: Web application (modern browsers with HTML5 video support, WebAssembly for FFmpeg)
**Project Type**: Web application (existing Next.js structure)
**Performance Goals**: <3s clip loading, <1s trim feedback, <100ms UI interactions, 100-200ms clip transitions, 90s export for 2min timelines
**Constraints**: Browser memory limits for FFmpeg processing, R2 bandwidth costs, 200ms max transition gap, 1s minimum clip duration
**Scale/Scope**: Support timelines with 20+ clips, multiple concurrent edit sessions per user, background export/regeneration jobs

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### I. API Integration First ✅ PASS

**Compliance**:
- Cloudflare R2 storage will be integrated via dedicated module `lib/integrations/r2.ts`
- Video regeneration will reuse existing `lib/integrations/sora.ts` and `lib/integrations/veo.ts` modules
- All integration modules already provide typed interfaces, error handling, cost estimation, and status polling
- FFmpeg processing will be wrapped in `lib/video/processor.ts` with error handling and progress callbacks

**Actions Required**: Create new `lib/integrations/r2.ts` module following existing integration patterns

### II. Security by Default (NON-NEGOTIABLE) ✅ PASS

**Compliance**:
- Timeline and edit session data will be stored server-side with user authentication
- Video URLs from R2 will use signed, time-limited tokens (existing pattern from Vercel Blob)
- Authorization checks will verify storyboard ownership before allowing editor access (IDOR prevention)
- No sensitive data exposed client-side
- Regeneration API calls will verify user owns the storyboard/clip before processing

**Actions Required**:
- Implement ownership verification middleware for editor routes
- Generate signed R2 URLs with 1-hour expiration for video access

### III. Real-time User Feedback ✅ PASS

**Compliance**:
- Editor will poll for clip status every 3 seconds during generation/regeneration
- Progress indicators for: clip loading, trim operations, timeline playback, export processing
- Cost estimates displayed before confirming regeneration requests (reusing existing cost calculation)
- Loading states for all async operations (save timeline, load clips, export)
- Error messages with actionable guidance (e.g., "Export failed: insufficient storage. Please delete old exports and retry.")

**Actions Required**: None - specification already mandates real-time feedback requirements

### IV. Type Safety & Validation ✅ PASS

**Compliance**:
- All timeline/clip data structures will be defined in `lib/types.ts` with strict TypeScript types
- Zod schemas for API request/response validation (timeline edits, export settings, regeneration requests)
- No `any` types unless explicitly justified in comments
- Runtime validation for user inputs (trim ranges, clip order, export format selection)
- Type guards for video format discrimination (MP4 vs WebM)

**Actions Required**:
- Extend `lib/types.ts` with Timeline, Clip, EditSession, RegenerationRequest, ExportJob types
- Create Zod schemas for API contracts in `/contracts/` directory

### V. Testing Critical Paths ✅ PASS

**Compliance**:
- Timeline state management logic (trim calculations, clip ordering) will have unit tests
- FFmpeg video processing will have mocked tests verifying trim/concat operations
- R2 integration will have mocked tests for upload/download/URL signing
- Cost calculation for regeneration will reuse existing tested functions
- API routes will have integration tests for timeline CRUD and export initiation

**Actions Required**:
- Create `test/video-editor/timeline.test.ts` for timeline state logic
- Create `test/video-editor/processor.test.ts` for FFmpeg operations
- Create `test/integrations/r2.test.ts` for R2 storage module

### Security & Privacy Requirements ✅ PASS

**Compliance**:
- NextAuth v5 session validation required to access editor
- Authorization checks on all editor API routes (verify storyboard ownership)
- Video URLs use signed tokens with 1-hour expiration
- CSRF protection via Next.js built-in (POST/PUT/DELETE require auth)
- Edit sessions stored server-side, never in localStorage (prevents data leakage)

**Actions Required**: Implement per-request ownership verification in editor API middleware

### Gate Status: ✅ ALL GATES PASSED

No constitution violations. All principles satisfied by design. Proceed to Phase 0 research.

## Project Structure

### Documentation (this feature)

```
specs/001-video-editor/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```
src/app/
├── editor/
│   └── [storyboardId]/
│       └── page.tsx                    # Editor route (NEW)
├── api/
│   ├── editor/
│   │   ├── timeline/route.ts           # Timeline CRUD (NEW)
│   │   ├── export/route.ts             # Export initiation (NEW)
│   │   └── regenerate/route.ts         # Clip regeneration (NEW)
│   └── video/                          # Existing video generation
├── components/
│   ├── VideoEditor.tsx                  # Main editor UI (NEW)
│   ├── VideoPlayer.tsx                  # Player component (NEW)
│   ├── Timeline.tsx                     # Timeline component (NEW)
│   ├── TimelineClip.tsx                 # Individual clip UI (NEW)
│   ├── ExportDialog.tsx                 # Export settings modal (NEW)
│   └── RegenerationDialog.tsx           # Regeneration modal (NEW)

lib/
├── types.ts                             # Add Timeline, Clip, EditSession, ExportJob types (EXTEND)
├── integrations/
│   ├── r2.ts                           # Cloudflare R2 storage (NEW)
│   ├── sora.ts                         # Existing - reuse for regeneration
│   └── veo.ts                          # Existing - reuse for regeneration
├── video/
│   ├── processor.ts                    # FFmpeg video processing (NEW)
│   ├── timeline.ts                     # Timeline state management (NEW)
│   └── export.ts                       # Export logic (NEW)
└── db/
    └── timeline.ts                     # Timeline DB queries (NEW)

database/
└── migrations/
    └── 002_video_editor.sql            # Timeline, EditSession, ExportJob tables (NEW)

test/
├── video-editor/
│   ├── timeline.test.ts                # Timeline logic tests (NEW)
│   ├── processor.test.ts               # FFmpeg tests (NEW)
│   └── api.test.ts                     # API route tests (NEW)
└── integrations/
    └── r2.test.ts                      # R2 storage tests (NEW)

workers/
└── export-worker.ts                    # Background export processing (NEW)
```

**Structure Decision**: Web application structure using Next.js App Router. Editor accessible at `/editor/[storyboardId]` route. New components and API routes added to existing structure. Video processing handled via BullMQ workers (existing pattern for video generation). R2 integration added to `lib/integrations/` following established patterns.

## Complexity Tracking

*No constitution violations - this section is empty.*
