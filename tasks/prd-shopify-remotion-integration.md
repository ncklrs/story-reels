# PRD: Shopify + Remotion Integration

## Introduction

Extend the Sora Video Generator platform to integrate with Shopify stores for automated product video generation. This enables merchants to:

1. **Connect their Shopify store** via OAuth and sync product catalogs
2. **Generate UGC-style product videos** on demand using AI (Sora 2/Veo 3.1)
3. **Compose multi-scene videos** with Remotion for transitions, overlays, and audio
4. **Publish to Shopify App Store** as an official app for broad distribution

The integration transforms product photos and metadata into polished, ad-ready video content without manual editing.

---

## Goals

- Enable one-click Shopify store connection via OAuth 2.0
- Sync and cache product catalogs with rate limiting and pagination
- Generate product-focused AI videos using existing Sora/Veo infrastructure
- Compose multi-scene videos with Remotion including transitions and overlays
- Provide a timeline editor for customizing compositions
- Deploy via Remotion Lambda for serverless, cost-effective rendering
- Meet Shopify App Store compliance requirements for public distribution
- Support multiple export formats (16:9, 9:16 for TikTok/Reels)

---

## User Stories

### Phase 1: Shopify Integration (Weeks 1-4)

#### US-001: Shopify OAuth Connection
**Description:** As a merchant, I want to connect my Shopify store so the platform can access my product catalog.

**Acceptance Criteria:**
- [ ] "Connect Shopify Store" button initiates OAuth flow
- [ ] Redirect to Shopify consent screen with required scopes: `read_products`, `read_inventory`, `read_files`, `read_product_listings`
- [ ] Callback handler exchanges authorization code for access token
- [ ] Access token encrypted before storage in database
- [ ] Shop metadata (name, domain, currency) fetched and stored
- [ ] Success message displayed with store name
- [ ] Error handling for denied permissions or network failures
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

#### US-002: Shopify Store Data Models
**Description:** As a developer, I need database models to store Shopify connection and product data.

**Acceptance Criteria:**
- [ ] `ShopifyStore` model with fields: id, userId, shopDomain, shopName, accessToken (encrypted), tokenHash, scopes, isActive, lastSyncedAt
- [ ] `ShopifyProduct` model with fields: id, storeId, shopifyId, title, description, vendor, productType, tags, status, price, compareAtPrice, currency, inventoryCount, images (JSON), videos (JSON), handle, metafields
- [ ] Unique constraint on `storeId + shopifyId` for products
- [ ] Cascading delete from User to Store to Products
- [ ] Migration generated and applied successfully
- [ ] Typecheck passes

#### US-003: ShopifyClient API Wrapper
**Description:** As a developer, I need a type-safe client to interact with Shopify Admin API.

**Acceptance Criteria:**
- [ ] `ShopifyClient` class in `lib/integrations/shopify.ts`
- [ ] Constructor accepts shop domain and access token
- [ ] `getProducts(cursor?, limit)` returns paginated product list
- [ ] `getProductById(id)` returns single product with variants
- [ ] `getProductImages(productId)` returns array of images with position
- [ ] Rate limiting: max 2 req/sec for standard stores with exponential backoff
- [ ] Uses existing `retryWithBackoff` pattern from codebase
- [ ] GraphQL queries typed with TypeScript
- [ ] Typecheck passes

#### US-004: Product Sync Job
**Description:** As a merchant, I want my products to sync automatically so the catalog stays current.

**Acceptance Criteria:**
- [ ] BullMQ job queue `product-sync` created
- [ ] Worker fetches all products with cursor-based pagination
- [ ] Products upserted (insert or update) in database
- [ ] `lastSyncedAt` timestamp updated on store
- [ ] Progress tracking (products synced / total)
- [ ] Manual sync trigger via API endpoint `POST /api/shopify/products/sync`
- [ ] Error handling with retry for transient failures
- [ ] Typecheck passes

#### US-005: Product Browser UI
**Description:** As a merchant, I want to browse my synced products to select ones for video generation.

**Acceptance Criteria:**
- [ ] Product list page at `/products` showing synced products
- [ ] Grid view with product image, title, price, status badge
- [ ] Search by product title
- [ ] Filter by status (active, draft, archived)
- [ ] Pagination with 20 products per page
- [ ] "Generate Video" button on each product card
- [ ] Empty state when no products synced
- [ ] Loading skeleton during fetch
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

#### US-006: Disconnect Shopify Store
**Description:** As a merchant, I want to disconnect my store if I no longer want the integration.

**Acceptance Criteria:**
- [ ] "Disconnect Store" button in settings
- [ ] Confirmation dialog before disconnect
- [ ] Revokes access token with Shopify API
- [ ] Deletes ShopifyStore and all associated products from database
- [ ] Redirects to connection page
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

---

### Phase 2: Product Prompts (Weeks 5-7)

#### US-007: Product Prompt Function
**Description:** As a developer, I need a function to generate AI video prompts from product data.

**Acceptance Criteria:**
- [ ] `makeProductPrompt(product, template, preset)` function in `lib/soraPrompt.ts`
- [ ] Extracts product title, description, vendor, price
- [ ] Interpolates product data into template placeholders (`{product.title}`, etc.)
- [ ] Includes camera settings from preset
- [ ] Includes lighting and color palette
- [ ] Returns formatted prompt string under 1000 characters
- [ ] Typecheck passes

#### US-008: UGC Scene Templates
**Description:** As a developer, I need predefined scene templates for common product video styles.

**Acceptance Criteria:**
- [ ] `UGC_SCENE_TEMPLATES` object in `lib/ugcTemplates.ts`
- [ ] Categories: `productShowcase`, `unboxing`, `comparison`, `testimonial`
- [ ] Each template has: id, name, action (with placeholders), duration, cameraHint
- [ ] At least 3 templates per category
- [ ] TypeScript types for template structure
- [ ] Typecheck passes

#### US-009: Image Reference Processing
**Description:** As a developer, I need to process product images for use as AI video references.

**Acceptance Criteria:**
- [ ] `processProductImages(product, maxImages)` function in `lib/productImageProcessor.ts`
- [ ] Sorts images by position (primary first)
- [ ] Downloads images and validates minimum 1000x1000 resolution
- [ ] Converts to base64 for Sora API or keeps URL for Veo
- [ ] Returns array of processed image references
- [ ] Handles missing/broken images gracefully
- [ ] Typecheck passes

#### US-010: Single Product Scene Generation
**Description:** As a merchant, I want to generate a single video scene from a product.

**Acceptance Criteria:**
- [ ] "Quick Generate" button on product detail page
- [ ] Template selector dropdown (hero shot, lifestyle, etc.)
- [ ] Preview of generated prompt before submission
- [ ] Submits to existing video generation queue
- [ ] Product image used as reference (Sora: 1 image, Veo: up to 3)
- [ ] Progress shown in existing video list
- [ ] Generated video associated with product in database
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

---

### Phase 3: UGC Campaigns (Weeks 8-10)

#### US-011: UGC Campaign Data Models
**Description:** As a developer, I need models to store multi-scene video campaigns.

**Acceptance Criteria:**
- [ ] `UGCCampaign` model: id, userId, storeId, productId, name, style, scenes (JSON), status, templateId
- [ ] `UGCTemplate` model: id, name, description, category, sceneTemplates (JSON), defaultStyle, defaultDuration, useCount, isPublic
- [ ] `ProductVideo` model: id, campaignId, productId, timelineId, style, duration, videoUrl, thumbnailUrl, status, scenes (JSON), composition (JSON)
- [ ] Relations: Campaign → Product, Campaign → ProductVideos, ProductVideo → Timeline
- [ ] Migration generated and applied
- [ ] Typecheck passes

#### US-012: Campaign Builder UI
**Description:** As a merchant, I want to create a multi-scene video campaign for my product.

**Acceptance Criteria:**
- [ ] "Create Campaign" button on product page
- [ ] Campaign name input
- [ ] Template selector (loads UGCTemplates from database)
- [ ] Scene list showing selected template's scenes
- [ ] Drag-to-reorder scenes
- [ ] Add/remove individual scenes
- [ ] Per-scene template override
- [ ] "Save Draft" and "Generate" buttons
- [ ] Campaign saved to database on save
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

#### US-013: Campaign Scene Generation
**Description:** As a merchant, I want all scenes in my campaign to generate automatically.

**Acceptance Criteria:**
- [ ] "Generate All Scenes" triggers batch job
- [ ] Each scene queued as separate video generation job
- [ ] Jobs linked to campaign and scene index
- [ ] Progress bar showing X of Y scenes complete
- [ ] Individual scene retry on failure
- [ ] All scenes complete triggers "Ready to Compose" status
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

#### US-014: Campaign Management List
**Description:** As a merchant, I want to view and manage all my campaigns.

**Acceptance Criteria:**
- [ ] Campaigns list page at `/campaigns`
- [ ] Shows campaign name, product, status, scene count, created date
- [ ] Status badges: draft, generating, ready, rendered, failed
- [ ] Click to edit campaign
- [ ] Delete campaign with confirmation
- [ ] Filter by status
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

---

### Phase 4: Basic Remotion (Weeks 11-15)

#### US-015: Remotion Project Setup
**Description:** As a developer, I need Remotion configured for video composition.

**Acceptance Criteria:**
- [ ] Remotion dependencies installed: `remotion`, `@remotion/bundler`, `@remotion/renderer`, `@remotion/lambda`
- [ ] `remotion/` directory with project structure
- [ ] `remotion/Root.tsx` with composition registration
- [ ] `remotion/index.ts` entry point
- [ ] Remotion dev server runs with `npm run remotion:dev`
- [ ] Typecheck passes

#### US-016: ProductVideo Composition
**Description:** As a developer, I need a Remotion composition that stitches scenes together.

**Acceptance Criteria:**
- [ ] `ProductVideoComposition` component in `remotion/compositions/ProductVideo.tsx`
- [ ] Props: scenes array, transitions config, audio config
- [ ] `<Sequence>` for each scene with calculated start frame
- [ ] Videos load from URL via `<Video>` component
- [ ] Total duration calculated from scene durations
- [ ] 30fps, 1920x1080 default
- [ ] Typecheck passes

#### US-017: Scene Layer Component
**Description:** As a developer, I need a component to display individual scenes with transitions.

**Acceptance Criteria:**
- [ ] `SceneLayer` component with videoUrl and transition props
- [ ] Supports transition types: none, crossfade, wipe, slide
- [ ] Transition duration configurable (default 0.5s / 15 frames)
- [ ] Fade in/out using `interpolate()` for opacity
- [ ] Video scales to fill frame with object-fit
- [ ] Typecheck passes

#### US-018: Remotion Lambda Deployment
**Description:** As a developer, I need Remotion Lambda deployed for serverless rendering.

**Acceptance Criteria:**
- [ ] Lambda function deployed via `npx remotion lambda functions deploy`
- [ ] S3 bucket created for render outputs
- [ ] IAM roles configured with minimal permissions
- [ ] Environment variables set: `REMOTION_AWS_*`
- [ ] Test render completes successfully
- [ ] Cost estimation documented
- [ ] Typecheck passes

#### US-019: Remotion Render Worker
**Description:** As a developer, I need a BullMQ worker that triggers Remotion renders.

**Acceptance Criteria:**
- [ ] `remotion-render` queue created
- [ ] Worker in `workers/remotion-render-worker.ts`
- [ ] Accepts job with productVideoId and composition props
- [ ] Calls Remotion Lambda `renderMediaOnLambda()`
- [ ] Polls for completion with progress updates
- [ ] Downloads rendered video from S3
- [ ] Uploads to R2 storage
- [ ] Updates ProductVideo record with URL and status
- [ ] Error handling with failure status
- [ ] Typecheck passes

#### US-020: Compose Campaign Button
**Description:** As a merchant, I want to compose my campaign scenes into a final video.

**Acceptance Criteria:**
- [ ] "Compose Video" button appears when all scenes complete
- [ ] Click enqueues Remotion render job
- [ ] Progress bar shows render percentage
- [ ] Preview thumbnail generated on completion
- [ ] Download button for final MP4
- [ ] Video preview player
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

---

### Phase 5: Advanced Remotion (Weeks 16-19)

#### US-021: Transition Presets
**Description:** As a merchant, I want to choose transitions between scenes.

**Acceptance Criteria:**
- [ ] Transition selector between each scene pair
- [ ] Options: none, crossfade, wipe-left, wipe-right, slide-up, slide-down, zoom
- [ ] Preview thumbnail showing transition style
- [ ] Per-transition duration slider (0.25s - 1s)
- [ ] Transitions saved to campaign composition config
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

#### US-022: Text Overlay Component
**Description:** As a developer, I need a Remotion component for text overlays.

**Acceptance Criteria:**
- [ ] `TextOverlay` component with text, style, animation props
- [ ] Position options: top, center, bottom, custom x/y
- [ ] Font selection from web-safe fonts
- [ ] Text animation: fade, slide, typewriter
- [ ] Background box option with opacity
- [ ] Typecheck passes

#### US-023: Product Info Overlays
**Description:** As a merchant, I want to add product info overlays to my videos.

**Acceptance Criteria:**
- [ ] Overlay editor panel in campaign builder
- [ ] Predefined overlays: product title, price, CTA button
- [ ] Custom text overlay option
- [ ] Start/end time selectors (snap to scenes)
- [ ] Position and style customization
- [ ] Preview in composition
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

#### US-024: Background Audio
**Description:** As a merchant, I want to add background music to my product videos.

**Acceptance Criteria:**
- [ ] Audio library with royalty-free tracks (minimum 10 tracks)
- [ ] Audio picker in campaign builder
- [ ] Volume slider (0-100%)
- [ ] Fade in/out at video start/end
- [ ] Audio waveform preview
- [ ] Option to upload custom audio
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

#### US-025: Export Format Options
**Description:** As a merchant, I want to export videos in multiple formats.

**Acceptance Criteria:**
- [ ] Format selector: 16:9 (landscape), 9:16 (portrait/TikTok), 1:1 (square)
- [ ] Resolution options: 1080p, 720p, 480p
- [ ] Codec: H.264 (MP4)
- [ ] Composition auto-adjusts to selected format
- [ ] Multiple exports from same campaign supported
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

---

### Phase 6: Timeline Editor (Weeks 20-23)

#### US-026: Timeline UI Component
**Description:** As a developer, I need a visual timeline for editing compositions.

**Acceptance Criteria:**
- [ ] Timeline component at `/editor/:campaignId`
- [ ] Horizontal tracks: Video, Overlays, Audio
- [ ] Scene clips draggable on video track
- [ ] Playhead with current time indicator
- [ ] Zoom in/out controls
- [ ] Snap-to-grid option
- [ ] Time ruler in seconds/frames
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

#### US-027: Scene Clip Editing
**Description:** As a merchant, I want to trim and adjust scenes on the timeline.

**Acceptance Criteria:**
- [ ] Click scene clip to select
- [ ] Drag edges to trim in/out points
- [ ] Drag clip to reposition
- [ ] Split clip at playhead
- [ ] Delete clip with keyboard shortcut
- [ ] Undo/redo support (Ctrl+Z / Ctrl+Shift+Z)
- [ ] Changes saved to composition config
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

#### US-028: Overlay Track Editing
**Description:** As a merchant, I want to position overlays visually on the timeline.

**Acceptance Criteria:**
- [ ] Overlay clips on separate track
- [ ] Drag to position in time
- [ ] Drag edges to adjust duration
- [ ] Double-click to edit text/style
- [ ] Layer ordering for overlapping overlays
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

#### US-029: Preview Player
**Description:** As a merchant, I want to preview my composition before rendering.

**Acceptance Criteria:**
- [ ] Preview panel showing current composition
- [ ] Play/pause controls
- [ ] Scrub by dragging playhead
- [ ] Frame-accurate preview using Remotion Player
- [ ] Mute button for audio
- [ ] Full-screen option
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

#### US-030: Timeline to Remotion Sync
**Description:** As a developer, I need timeline edits to sync to Remotion composition.

**Acceptance Criteria:**
- [ ] Timeline state stored in React context
- [ ] State serializes to composition JSON
- [ ] Changes debounced and auto-saved (500ms)
- [ ] Composition JSON used for render
- [ ] Consistent frame calculations (30fps)
- [ ] Typecheck passes

---

### Phase 7: Shopify App Store & Optimization (Weeks 24-26)

#### US-031: Shopify App Manifest
**Description:** As a developer, I need the app configured for Shopify App Store.

**Acceptance Criteria:**
- [ ] `shopify.app.toml` manifest file
- [ ] App name, description, scopes defined
- [ ] Redirect URLs configured
- [ ] Embedded app configuration
- [ ] App proxy settings (if needed)
- [ ] Typecheck passes

#### US-032: Session Token Authentication
**Description:** As a developer, I need Shopify session tokens for embedded app auth.

**Acceptance Criteria:**
- [ ] Session token validation middleware
- [ ] Extracts shop domain and session from token
- [ ] Verifies token signature with app secret
- [ ] Refreshes session on expiry
- [ ] Works with App Bridge 4.x
- [ ] Typecheck passes

#### US-033: App Embed Mode
**Description:** As a merchant, I want to use the app within Shopify admin.

**Acceptance Criteria:**
- [ ] App loads as embedded iframe in Shopify admin
- [ ] Uses Shopify Polaris components for consistent UI
- [ ] App Bridge for navigation and toasts
- [ ] Fullscreen mode for timeline editor
- [ ] Back button returns to Shopify admin
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

#### US-034: Usage-Based Billing
**Description:** As a business, I want to charge merchants based on video renders.

**Acceptance Criteria:**
- [ ] Shopify Billing API integration
- [ ] Usage charges per rendered video
- [ ] Monthly cap option for merchants
- [ ] Usage dashboard showing renders and costs
- [ ] Upgrade prompts when approaching limits
- [ ] Typecheck passes
- [ ] Verify in browser using Playwright MCP tools

#### US-035: Performance Optimization
**Description:** As a developer, I need the platform optimized for production.

**Acceptance Criteria:**
- [ ] Product cache with 4-hour TTL (Redis)
- [ ] Lazy loading for product images
- [ ] Bundle size under 500KB (gzipped)
- [ ] Remotion bundle cached between renders
- [ ] Database queries optimized with proper indexes
- [ ] Rate limiting on public API endpoints
- [ ] Typecheck passes

#### US-036: Error Monitoring & Logging
**Description:** As a developer, I need comprehensive error tracking.

**Acceptance Criteria:**
- [ ] Sentry integration for error tracking
- [ ] Structured logging for job queues
- [ ] Failed job alerts via webhook/email
- [ ] Render failure categorization (timeout, memory, etc.)
- [ ] Dashboard for job success rates
- [ ] Typecheck passes

---

## Functional Requirements

### Shopify Integration
- FR-1: The system must authenticate with Shopify using OAuth 2.0 and store encrypted access tokens
- FR-2: The system must sync products from Shopify with cursor-based pagination respecting rate limits (2 req/sec)
- FR-3: The system must refresh product data on manual trigger or scheduled sync
- FR-4: The system must store product images as JSON arrays with position metadata

### UGC Generation
- FR-5: The system must generate video prompts from product data using configurable templates
- FR-6: The system must support image references for AI video generation (1 for Sora, up to 3 for Veo)
- FR-7: The system must validate product images meet minimum resolution (1000x1000)
- FR-8: The system must track campaign state: draft → generating → ready → rendered

### Remotion Composition
- FR-9: The system must stitch multiple video scenes into a single composition
- FR-10: The system must support transitions between scenes (crossfade, wipe, slide)
- FR-11: The system must overlay text with customizable position, style, and animation
- FR-12: The system must mix background audio with volume control and fade
- FR-13: The system must render via Remotion Lambda for serverless scaling

### Timeline Editor
- FR-14: The system must display video, overlay, and audio tracks visually
- FR-15: The system must support drag operations for clips (move, trim, reorder)
- FR-16: The system must preview compositions in real-time using Remotion Player
- FR-17: The system must persist timeline state with auto-save

### Export
- FR-18: The system must export videos in 16:9, 9:16, and 1:1 aspect ratios
- FR-19: The system must support 1080p, 720p, and 480p resolutions
- FR-20: The system must upload rendered videos to R2 storage with CDN delivery

### Shopify App Store
- FR-21: The system must function as an embedded Shopify app using App Bridge
- FR-22: The system must use Shopify session tokens for authentication
- FR-23: The system must bill merchants via Shopify Billing API

---

## Non-Goals (Out of Scope)

- **Automatic priority scheduling** - No due-date-based priority for renders
- **Real-time collaboration** - Single user editing per campaign
- **Custom AI model training** - Use existing Sora/Veo models only
- **Video hosting** - Export to merchant's own storage or Shopify CDN
- **Social media direct posting** - Provide downloads, merchants post manually
- **WooCommerce/BigCommerce** - Shopify only for initial release
- **Mobile app** - Web-only, responsive for tablet
- **Voiceover generation** - Background music only, no AI voice
- **3D product renders** - 2D video from photos only

---

## Design Considerations

### UI Components
- Reuse existing video player component for previews
- Use Shopify Polaris components when embedded
- Timeline editor inspired by Adobe Premiere/DaVinci Resolve simplicity
- Drag-and-drop powered by `@dnd-kit/core`

### Color Coding
- Scene clips: Blue
- Text overlays: Yellow
- Audio: Green
- Transitions: Orange markers

### Responsive Behavior
- Timeline editor requires minimum 1024px width
- Mobile shows simplified campaign management (no timeline)

---

## Technical Considerations

### Dependencies
```json
{
  "@shopify/shopify-api": "^9.0.0",
  "@shopify/polaris": "^12.0.0",
  "@shopify/app-bridge-react": "^4.0.0",
  "remotion": "^4.0.0",
  "@remotion/bundler": "^4.0.0",
  "@remotion/renderer": "^4.0.0",
  "@remotion/lambda": "^4.0.0",
  "@remotion/player": "^4.0.0",
  "@dnd-kit/core": "^6.0.0",
  "colorthief": "^2.4.0"
}
```

### Environment Variables
```env
# Shopify
SHOPIFY_APP_CLIENT_ID=
SHOPIFY_APP_CLIENT_SECRET=
SHOPIFY_APP_REDIRECT_URI=
SHOPIFY_SCOPES=read_products,read_inventory,read_files,read_product_listings

# Remotion Lambda
REMOTION_AWS_ACCESS_KEY_ID=
REMOTION_AWS_SECRET_ACCESS_KEY=
REMOTION_AWS_REGION=us-east-1
REMOTION_S3_BUCKET=

# Feature Flags
FEATURE_SHOPIFY_ENABLED=true
FEATURE_REMOTION_ENABLED=true
```

### Infrastructure
- Remotion Lambda: ~$0.01-0.05/video render
- Redis cache for product data (4-hour TTL)
- BullMQ queues: `video-generation`, `product-sync`, `remotion-render`
- Separate render concurrency (2 max) due to CPU intensity

### Integration Points
- Existing `lib/soraPrompt.ts` - Add `makeProductPrompt()`
- Existing `lib/videoGeneration.ts` - Add image reference support
- Existing BullMQ workers - Add new queues
- Existing Timeline/EditSession models - Connect to Remotion

---

## Success Metrics

- Merchants can connect Shopify store in under 60 seconds
- Product sync completes within 5 minutes for 1000 products
- Single scene generates in under 3 minutes (existing SLA)
- Composition renders at 1080p in under 5 minutes for 60-second video
- Timeline editor loads in under 2 seconds
- Zero data loss on disconnect (proper cascade deletes)
- Shopify App Store approval within 2 submission attempts

---

## Open Questions

1. **Billing tiers:** Per-render vs subscription vs hybrid model?
2. **Free tier:** How many free renders before billing?
3. **Video retention:** How long to keep rendered videos in storage?
4. **Template marketplace:** Allow community templates in future?
5. **Analytics:** Track video performance (views, engagement) from Shopify?
6. **Localization:** Support non-English product descriptions in prompts?

---

## Appendix: API Endpoints

### Shopify Integration
```
POST   /api/shopify/connect              # Initiate OAuth
GET    /api/shopify/callback             # OAuth callback
POST   /api/shopify/disconnect           # Disconnect store
GET    /api/shopify/store                # Get connected store info
GET    /api/shopify/products             # List products (paginated)
POST   /api/shopify/products/sync        # Trigger product sync
GET    /api/shopify/products/:id         # Get product details
```

### UGC Campaigns
```
POST   /api/campaigns                    # Create campaign
GET    /api/campaigns                    # List campaigns
GET    /api/campaigns/:id                # Get campaign
PUT    /api/campaigns/:id                # Update campaign
DELETE /api/campaigns/:id                # Delete campaign
POST   /api/campaigns/:id/generate       # Generate all scenes
POST   /api/campaigns/:id/compose        # Trigger Remotion render
```

### Templates
```
GET    /api/templates                    # List templates
GET    /api/templates/:id                # Get template details
```

### Product Videos
```
GET    /api/products/:id/videos          # List videos for product
GET    /api/videos/:id                   # Get video details
POST   /api/videos/:id/regenerate        # Regenerate scene
DELETE /api/videos/:id                   # Delete video
```

### Remotion
```
GET    /api/render/:id/status            # Check render status
GET    /api/render/:id/download          # Get download URL
```

---

*PRD generated: January 2026*
*Source: specs/SHOPIFY_REMOTION_INTEGRATION.md*
