# Tasks: Video Editor for Storyboards

**Input**: Design documents from `/specs/001-video-editor/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Tests are NOT explicitly requested in the specification, so test tasks are omitted. Focus on implementation tasks that deliver user value.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions
- **Web app**: `src/app/`, `lib/` at repository root
- Paths shown below use Next.js App Router structure

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [X] T001 [P] Install @aws-sdk/client-s3 and @aws-sdk/s3-request-presigner for Cloudflare R2 integration
- [X] T002 [P] Add R2 environment variables to .env.example (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME)
- [X] T003 [P] Configure CORS headers for SharedArrayBuffer in next.config.ts (Cross-Origin-Opener-Policy, Cross-Origin-Embedder-Policy)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T004 Create Cloudflare R2 integration module in lib/integrations/r2.ts with upload, download, and signed URL functions
- [X] T005 Run database migration database/migrations/002_video_editor.sql to create Timeline, EditSession, RegenerationRequest, ExportJob tables
- [X] T006 Update Prisma schema with npx prisma db pull and npx prisma generate
- [X] T007 [P] Extend lib/types.ts with Timeline, TimelineClip, EditSession, RegenerationRequest, ExportJob type definitions
- [X] T008 [P] Create Zod schemas for timeline API validation in lib/schemas/timeline.ts
- [X] T009 [P] Create ownership verification middleware in lib/middleware/verify-ownership.ts for editor routes

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - View and Play Generated Videos (Priority: P1) 🎯 MVP

**Goal**: Users can review AI-generated video clips in a dedicated editing interface to assess quality before making adjustments

**Independent Test**: Generate video clips through existing storyboard feature, open editor at /editor/[storyboardId], verify all clips load and play with standard controls

### Implementation for User Story 1

- [X] T010 [P] [US1] Create editor route page in src/app/editor/[storyboardId]/page.tsx with session auth and ownership verification
- [X] T011 [P] [US1] Create timeline API route GET /api/editor/timeline in src/app/api/editor/timeline/route.ts to load timeline for storyboard
- [X] T012 [P] [US1] Create timeline API route POST /api/editor/timeline to create new timeline from storyboard clips
- [X] T013 [P] [US1] Create database helper functions in lib/db/timeline.ts for timeline CRUD operations
- [X] T014 [P] [US1] Create VideoEditor main component in src/app/components/VideoEditor.tsx with state management
- [X] T015 [P] [US1] Create VideoPlayer component in src/app/components/VideoPlayer.tsx with HTML5 video element and standard controls
- [X] T016 [US1] Implement timeline-to-clip data mapping in VideoEditor to generate signed R2 URLs for each clip on load
- [X] T017 [US1] Add loading indicators for clips still generating in VideoEditor component
- [X] T018 [US1] Implement clip selection handler in VideoEditor to play selected clip in VideoPlayer

**Checkpoint**: At this point, User Story 1 should be fully functional - users can load editor, view clips, and play them individually

---

## Phase 4: User Story 2 - Trim and Rearrange Clips (Priority: P2)

**Goal**: Users can refine videos by trimming unwanted portions and reordering scenes for desired narrative flow

**Independent Test**: Load clips into editor, drag trim handles to adjust duration, drag clips to new positions, verify changes persist and preview correctly

### Implementation for User Story 2

- [ ] T019 [P] [US2] Create Timeline component in src/app/components/Timeline.tsx with @dnd-kit DndContext wrapper
- [ ] T020 [P] [US2] Create TimelineClip component in src/app/components/TimelineClip.tsx with trim handles and drag support
- [ ] T021 [P] [US2] Implement useSortable hook from @dnd-kit/sortable in TimelineClip for drag-and-drop
- [ ] T022 [US2] Add timeline PUT endpoint in src/app/api/editor/timeline/route.ts to persist clip changes
- [ ] T023 [US2] Implement trim handle drag logic in TimelineClip with real-time visual feedback and timestamp display
- [ ] T024 [US2] Add trim range validation in timeline API route (trimStart >= 0, trimEnd > trimStart, duration >= 1s)
- [ ] T025 [US2] Implement clip reorder handler in Timeline component using @dnd-kit onDragEnd event
- [ ] T026 [US2] Add optimistic UI updates in VideoEditor for instant feedback on trim/reorder actions
- [ ] T027 [US2] Persist EditSession state (currentClipId, playheadPosition, zoomLevel) on timeline updates

**Checkpoint**: At this point, User Stories 1 AND 2 work independently - users can view, play, trim, and rearrange clips

---

## Phase 5: User Story 3 - Preview Complete Timeline (Priority: P3)

**Goal**: Users can preview entire edited sequence from start to finish to ensure flow, timing, and transitions work as intended

**Independent Test**: Arrange and edit multiple clips, play complete timeline, verify all clips play in sequence with correct timing and 100-200ms transitions

### Implementation for User Story 3

- [ ] T028 [P] [US3] Create TimelinePlayer class in lib/video/timeline-player.ts with sequential playback logic
- [ ] T029 [P] [US3] Implement playClip method in TimelinePlayer with trim range enforcement using timeupdate event
- [ ] T030 [P] [US3] Implement transitionDelay method in TimelinePlayer for 150ms gaps between clips
- [ ] T031 [US3] Add "Play Timeline" button to VideoPlayer component that triggers TimelinePlayer.playTimeline()
- [ ] T032 [US3] Implement pause/resume functionality in TimelinePlayer with playhead position tracking
- [ ] T033 [US3] Add seek functionality to TimelinePlayer to jump to specific clip positions in timeline
- [ ] T034 [US3] Display timeline progress indicator in VideoPlayer showing current position across all clips

**Checkpoint**: All three user stories now work independently - users can view, edit, and preview complete timelines

---

## Phase 6: User Story 4 - Request Clip Regeneration (Priority: P4)

**Goal**: Users can request regeneration of specific clips with modification notes when unsatisfied with AI results, with token consumption tracked

**Independent Test**: Select clip, enter regeneration notes, submit request with cost confirmation, verify new clip replaces old one with token tracking

### Implementation for User Story 4

- [ ] T035 [P] [US4] Create regeneration API route POST /api/editor/regenerate in src/app/api/editor/regenerate/route.ts
- [ ] T036 [P] [US4] Create regeneration status API route GET /api/editor/regenerate/[requestId] for status polling
- [ ] T037 [P] [US4] Create RegenerationDialog component in src/app/components/RegenerationDialog.tsx with modification notes textarea
- [ ] T038 [P] [US4] Implement cost estimation endpoint GET /api/editor/regenerate/[requestId]/cost reusing existing Sora/Veo cost functions
- [ ] T039 [US4] Add right-click context menu to TimelineClip component with "Request Regeneration" option
- [ ] T040 [US4] Display cost estimate in RegenerationDialog before confirmation with token/credit breakdown
- [ ] T041 [US4] Create RegenerationRequest database record with status=pending on confirmation
- [ ] T042 [US4] Trigger video generation via existing Sora/Veo integration with modified prompt based on notes
- [ ] T043 [US4] Implement status polling in VideoEditor to check regeneration progress every 3 seconds
- [ ] T044 [US4] Replace original clip in timeline with newClipId when status=completed, preserving trim and position settings
- [ ] T045 [US4] Display error message with retry option if regeneration fails

**Checkpoint**: Four user stories complete - users can view, edit, preview, and regenerate clips

---

## Phase 7: User Story 5 - Export Final Video (Priority: P5)

**Goal**: Users can export edited timeline as single video file to download and use outside the application

**Independent Test**: Complete edited timeline, click Export, select format/quality settings, verify export produces downloadable video matching edited sequence

### Implementation for User Story 5

- [ ] T046 [P] [US5] Create export API route POST /api/editor/export in src/app/api/editor/export/route.ts
- [ ] T047 [P] [US5] Create export status API route GET /api/editor/export/[jobId] for progress tracking
- [ ] T048 [P] [US5] Create ExportDialog component in src/app/components/ExportDialog.tsx with format, quality, resolution options
- [ ] T049 [P] [US5] Create export worker in workers/export-worker.ts with BullMQ job processing
- [ ] T050 [US5] Implement FFmpeg concat command builder in lib/video/export.ts with trim filter application
- [ ] T051 [US5] Add "Export" button to VideoEditor that opens ExportDialog
- [ ] T052 [US5] Validate timeline has no pending clips in export API before creating ExportJob
- [ ] T053 [US5] Queue export job to BullMQ with timeline clips, format, quality, resolution parameters
- [ ] T054 [US5] Implement clip download from R2 in export worker to temporary directory
- [ ] T055 [US5] Execute FFmpeg with progress callbacks updating ExportJob.progress in database
- [ ] T056 [US5] Generate both MP4 and WebM formats in parallel if format=both selected
- [ ] T057 [US5] Upload export results to R2 and generate signed download URLs
- [ ] T058 [US5] Update ExportJob status to completed with mp4Url, webmUrl, file sizes
- [ ] T059 [US5] Display export progress percentage and estimated time in ExportDialog
- [ ] T060 [US5] Provide download links when export completes with format-specific buttons
- [ ] T061 [US5] Handle export failures with clear error messages and retry option

**Checkpoint**: All five user stories complete - full video editor workflow functional

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [ ] T062 [P] Add timeline DELETE endpoint in src/app/api/editor/timeline/route.ts for cleanup
- [ ] T063 [P] Implement user's export history API GET /api/editor/exports in src/app/api/editor/exports/route.ts
- [ ] T064 [P] Implement user's regeneration history API GET /api/editor/regenerations in src/app/api/editor/regenerations/route.ts
- [ ] T065 [P] Add error boundary component in src/app/components/ErrorBoundary.tsx for editor crashes
- [ ] T066 [P] Implement auto-save for EditSession every 10 seconds in VideoEditor
- [ ] T067 [P] Add keyboard shortcuts for timeline navigation (space=play/pause, arrow keys=seek)
- [ ] T068 [P] Optimize FFmpeg.wasm loading with lazy import and caching in VideoEditor
- [ ] T069 [P] Add confirmation dialog for unsaved changes when leaving editor
- [ ] T070 [P] Implement timeline zoom controls (zoom in/out, fit to window)
- [ ] T071 [P] Add visual indicators for clip loading status in Timeline component
- [ ] T072 Code cleanup and refactoring across editor components
- [ ] T073 Add accessibility improvements (ARIA labels, keyboard navigation, screen reader support)
- [ ] T074 Performance optimization for timelines with 20+ clips (virtualization if needed)
- [ ] T075 Update CLAUDE.md documentation with video editor usage examples

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3-7)**: All depend on Foundational phase completion
  - User stories can then proceed in parallel (if staffed)
  - Or sequentially in priority order (P1 → P2 → P3 → P4 → P5)
- **Polish (Phase 8)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) - No dependencies on other stories
- **User Story 2 (P2)**: Can start after Foundational (Phase 2) - Builds on US1 but independently testable with mock data
- **User Story 3 (P3)**: Can start after Foundational (Phase 2) - Uses US1/US2 components but independently testable
- **User Story 4 (P4)**: Can start after Foundational (Phase 2) - Integrates with US1 but independently testable
- **User Story 5 (P5)**: Can start after Foundational (Phase 2) - Works with any timeline, independently testable

### Within Each User Story

- Tasks marked [P] can run in parallel (different files, no dependencies)
- Non-parallel tasks must complete in order within the story
- Story complete when all tasks done and independent test passes

### Parallel Opportunities

- All Setup tasks (T001-T003) can run in parallel
- All Foundational tasks marked [P] (T007, T008, T009) can run in parallel after T004-T006 complete
- Once Foundational phase completes, all user story phases can start in parallel (if team capacity allows)
- Within each user story, tasks marked [P] can run in parallel
- Polish phase tasks (most marked [P]) can run in parallel

---

## Parallel Example: User Story 1

```bash
# After Foundational complete, launch these in parallel:
Task T010: "Create editor route page in src/app/editor/[storyboardId]/page.tsx"
Task T011: "Create timeline API route GET in src/app/api/editor/timeline/route.ts"
Task T012: "Create timeline API route POST"
Task T013: "Create database helper functions in lib/db/timeline.ts"
Task T014: "Create VideoEditor component in src/app/components/VideoEditor.tsx"
Task T015: "Create VideoPlayer component in src/app/components/VideoPlayer.tsx"

# Then sequential tasks (T016-T018) that integrate these components
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001-T003)
2. Complete Phase 2: Foundational (T004-T009) - CRITICAL
3. Complete Phase 3: User Story 1 (T010-T018)
4. **STOP and VALIDATE**: Test User Story 1 independently
5. Deploy/demo if ready

**MVP Deliverable**: Users can open video editor, view all their generated clips, and play them with standard video controls. This validates the core infrastructure and UI layout.

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 (T010-T018) → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 (T019-T027) → Test independently → Deploy/Demo (editing capability)
4. Add User Story 3 (T028-T034) → Test independently → Deploy/Demo (preview capability)
5. Add User Story 4 (T035-T045) → Test independently → Deploy/Demo (regeneration capability)
6. Add User Story 5 (T046-T061) → Test independently → Deploy/Demo (export capability)
7. Add Polish (T062-T075) → Final refinements

Each story adds value without breaking previous stories.

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together (everyone needs this)
2. Once Foundational is done:
   - Developer A: User Story 1 (T010-T018)
   - Developer B: User Story 2 (T019-T027) with mock timeline data
   - Developer C: User Story 3 (T028-T034) with mock timeline data
3. User Story 4 and 5 start after US1-3 integration tested
4. Polish phase distributed across team

---

## Notes

- [P] tasks = different files, no dependencies - can run in parallel
- [Story] label (US1, US2, etc.) maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Stop at any checkpoint to validate story independently
- Commit after each task or logical group
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
- File paths are absolute from repository root
- All API routes follow Next.js App Router conventions
- Database migrations must run before Prisma generation
- R2 integration follows existing Sora/Veo integration patterns
