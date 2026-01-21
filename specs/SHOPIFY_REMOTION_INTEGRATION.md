# Shopify + Remotion Integration Specification

> Technical analysis for integrating Shopify product data, UGC video generation, and Remotion timeline composition into the Sora Video Generator platform.

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Current Architecture Assessment](#1-current-architecture-assessment)
3. [Shopify Integration Requirements](#2-shopify-integration-requirements)
4. [UGC Video Generation Flow](#3-ugc-video-generation-flow)
5. [Remotion Integration](#4-remotion-integration)
6. [Technical Requirements](#5-technical-requirements)
7. [Architecture Recommendations](#6-architecture-recommendations)
8. [Open Questions](#7-open-questions)

---

## Executive Summary

This document outlines the technical requirements for extending the Sora Video Generator to:

1. **Pull Shopify products and photos** via Admin API integration
2. **Generate UGC videos on demand** from product data
3. **Implement Remotion** for timeline composition and video rendering

**Estimated Timeline:** 5-6 months (7 phases)

**Key Technologies:**
- Shopify Admin API (GraphQL) for product data
- Sora 2 / Veo 3.1 for AI video generation
- Remotion for React-based video composition
- BullMQ for job queue orchestration

---

## 1. Current Architecture Assessment

### Existing Foundation (Strengths)

| Component | Status | Relevance |
|-----------|--------|-----------|
| BullMQ + Redis job queue | ✅ Implemented | Reusable for product sync and render jobs |
| Multi-provider video generation (Sora/Veo) | ✅ Implemented | Extend with product-focused prompts |
| Structured prompt system (`lib/soraPrompt.ts`) | ✅ Implemented | Add `makeProductPrompt()` function |
| Prisma ORM with PostgreSQL | ✅ Implemented | Add new models for Shopify/UGC |
| Vercel Blob + R2 storage | ✅ Implemented | Store rendered videos |
| NextAuth v5 authentication | ✅ Implemented | Add Shopify OAuth provider |
| Timeline/EditSession models | ✅ In schema | Connect to Remotion compositions |
| FFmpeg integration | ✅ Installed | Used by Remotion under the hood |

### Current Limitations

- No e-commerce integration or product data models
- Prompt system designed for narrative storytelling, not product showcases
- No timeline rendering/composition logic
- No automated multi-scene product video workflows

---

## 2. Shopify Integration Requirements

### 2.1 API Integration Approach

**Recommended: Shopify Admin API (GraphQL)**

| API | Use Case | Recommendation |
|-----|----------|----------------|
| Admin API | Full product access, inventory, media | ✅ Use this |
| Storefront API | Public-facing data only | ❌ Too limited |

**OAuth Scopes Required:**
```
read_products
read_inventory
read_files
read_product_listings
```

### 2.2 Authentication Flow

```
1. User clicks "Connect Shopify Store"
2. Redirect to Shopify OAuth consent screen
3. Shopify redirects to callback with authorization code
4. Exchange code for access token (server-side)
5. Store encrypted token in ShopifyStore model
6. Fetch shop metadata (name, domain, currency)
```

### 2.3 API Client Architecture

```typescript
// lib/integrations/shopify.ts
class ShopifyClient {
  constructor(shop: string, accessToken: string)

  // Product operations
  async getProducts(cursor?: string, limit = 50): Promise<ShopifyProduct[]>
  async getProductById(id: string): Promise<ShopifyProduct>
  async getProductVariants(productId: string): Promise<ShopifyVariant[]>

  // Media operations
  async getProductImages(productId: string): Promise<ShopifyImage[]>
  async getProductVideos(productId: string): Promise<ShopifyVideo[]>

  // Inventory operations
  async getInventoryLevels(productId: string): Promise<InventoryLevel[]>
}
```

### 2.4 Rate Limiting Strategy

| Store Type | Rate Limit | Strategy |
|------------|------------|----------|
| Standard | 2 req/sec | Request queue with backoff |
| Shopify Plus | 40 req/sec | Bulk operations |

**Mitigations:**
- Implement exponential backoff (use existing `retryWithBackoff` pattern)
- Cache product data with 4-24 hour TTL
- Use GraphQL bulk operations where possible

### 2.5 Data Models

```prisma
model ShopifyStore {
  id              String    @id @default(uuid())
  userId          String    @unique
  shopDomain      String    // mystore.myshopify.com
  shopName        String
  accessToken     String    @db.Text // Encrypted
  tokenHash       String    // SHA-256 for lookups
  scopes          String[]  // Granted OAuth scopes
  isActive        Boolean   @default(true)
  lastSyncedAt    DateTime?
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  user            User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  products        ShopifyProduct[]

  @@index([userId])
  @@index([shopDomain])
  @@map("shopify_stores")
}

model ShopifyProduct {
  id              String    @id @default(uuid())
  storeId         String
  shopifyId       String    // Shopify's product ID
  title           String
  description     String?   @db.Text
  vendor          String?
  productType     String?
  tags            String[]
  status          String    // active, draft, archived
  price           Decimal?  @db.Decimal(10, 2)
  compareAtPrice  Decimal?  @db.Decimal(10, 2)
  currency        String    @default("USD")
  inventoryCount  Int?

  // Cached media URLs
  images          Json      // Array of {id, src, alt, position}
  videos          Json?     // Array of {id, src, duration}

  // Shopify metadata
  handle          String    // URL slug
  metafields      Json?     // Custom fields

  // Sync tracking
  lastSyncedAt    DateTime  @default(now())
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  store           ShopifyStore @relation(fields: [storeId], references: [id], onDelete: Cascade)
  ugcCampaigns    UGCCampaign[]
  productVideos   ProductVideo[]

  @@unique([storeId, shopifyId])
  @@index([storeId])
  @@index([status])
  @@map("shopify_products")
}
```

---

## 3. UGC Video Generation Flow

### 3.1 Product-to-Prompt Transformation

**New function: `makeProductPrompt()`**

```typescript
// lib/soraPrompt.ts
export function makeProductPrompt(
  product: ShopifyProduct,
  template: UGCSceneTemplate,
  preset: SoraPreset
): string {
  const sections: string[] = [];

  // 1. Style (from preset)
  sections.push(`Style: ${preset.style}.`);

  // 2. Subject (Product description)
  const productDesc = buildProductDescription(product);
  sections.push(`Subject: ${productDesc}.`);

  // 3. Action (from template with interpolation)
  const action = interpolateTemplate(template.action, product);
  sections.push(`Action: ${action}.`);

  // 4. Camera
  sections.push(`Camera: ${preset.camera.shot}, ${preset.camera.lens}, ${preset.camera.move}.`);

  // 5. Lighting
  if (preset.lighting) sections.push(`Lighting: ${preset.lighting}.`);

  // 6. Color Palette
  const palette = extractProductColors(product) || preset.palette;
  if (palette?.length) sections.push(`Palette: ${palette.join(', ')}.`);

  // 7. Sound
  if (preset.sound) sections.push(`Sound: ${preset.sound}.`);

  // 8. Duration
  sections.push(`Duration: ${template.duration} seconds.`);

  return sections.join(' ');
}
```

### 3.2 UGC Scene Templates

```typescript
// lib/ugcTemplates.ts
export const UGC_SCENE_TEMPLATES = {
  productShowcase: [
    {
      id: 'hero-shot',
      name: 'Hero Product Shot',
      action: '{product.title} rotating slowly on a clean white surface, studio lighting',
      duration: 6,
      cameraHint: 'slow 360 rotation, macro lens'
    },
    {
      id: 'feature-highlight',
      name: 'Feature Highlight',
      action: 'Close-up of {product.title} key features, smooth camera pan',
      duration: 8,
      cameraHint: 'macro close-up, slow pan'
    },
    {
      id: 'lifestyle-context',
      name: 'Lifestyle Shot',
      action: '{product.title} being used in a modern environment, natural and authentic',
      duration: 8,
      cameraHint: 'medium shot, handheld feel'
    }
  ],

  unboxing: [
    {
      id: 'box-reveal',
      name: 'Box Opening',
      action: 'Hands opening {product.vendor} packaging, revealing {product.title}',
      duration: 6,
      cameraHint: 'overhead shot, slow zoom in'
    },
    {
      id: 'first-impression',
      name: 'First Look',
      action: 'Person holding {product.title} for the first time with delight',
      duration: 8,
      cameraHint: 'close-up on hands and product'
    }
  ],

  comparison: [
    {
      id: 'side-by-side',
      name: 'Product Comparison',
      action: '{product.title} next to competitor, showing superior quality',
      duration: 8,
      cameraHint: 'split screen, medium shot'
    }
  ],

  testimonial: [
    {
      id: 'customer-review',
      name: 'Customer Testimonial',
      action: 'Happy customer showing {product.title}, explaining why they love it',
      duration: 10,
      cameraHint: 'medium shot, vlog style'
    }
  ]
};
```

### 3.3 Image Reference Integration

Both Sora and Veo support image references:

| Provider | Parameter | Limit |
|----------|-----------|-------|
| Sora 2 | `image_reference` | 1 image (base64 or URL) |
| Veo 3.1 | `reference_images` | 3 images |

**Image Processing Pipeline:**

```typescript
// lib/productImageProcessor.ts
export async function processProductImages(
  product: ShopifyProduct,
  maxImages: number = 3
): Promise<string[]> {
  const images = product.images as ShopifyImage[];

  if (!images?.length) return [];

  // Sort by position (primary image first)
  const sortedImages = images
    .sort((a, b) => a.position - b.position)
    .slice(0, maxImages);

  // Download and convert to base64
  return Promise.all(
    sortedImages.map(img => downloadAndEncodeImage(img.src))
  );
}
```

### 3.4 UGC Campaign Data Models

```prisma
model UGCCampaign {
  id              String    @id @default(uuid())
  userId          String
  storeId         String
  productId       String

  name            String
  style           String    // Preset key or custom style
  scenes          Json      // Array of scene configs
  generatedCount  Int       @default(0)
  status          String    @default("draft") // draft, active, completed

  templateId      String?   // UGCTemplate.id
  customPrompts   Json?     // Override prompts

  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  user            User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  product         ShopifyProduct @relation(fields: [productId], references: [id], onDelete: Cascade)
  videos          ProductVideo[]

  @@index([userId])
  @@index([productId])
  @@map("ugc_campaigns")
}

model UGCTemplate {
  id              String    @id @default(uuid())
  name            String
  description     String?   @db.Text
  category        String    // product_showcase, unboxing, comparison, lifestyle
  sceneTemplates  Json      // Array of scene definitions
  defaultStyle    String
  defaultDuration Int       @default(30)
  useCount        Int       @default(0)
  isPublic        Boolean   @default(true)

  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  @@index([category])
  @@map("ugc_templates")
}

model ProductVideo {
  id              String    @id @default(uuid())
  campaignId      String
  productId       String
  timelineId      String?   // Links to Timeline for editing

  style           String
  duration        Int       // Total seconds
  videoUrl        String?   @db.Text
  thumbnailUrl    String?   @db.Text

  status          String    @default("pending")
  errorMessage    String?   @db.Text

  scenes          Json      // Array of rendered scene references
  composition     Json?     // Remotion composition config

  createdAt       DateTime  @default(now())
  completedAt     DateTime?

  campaign        UGCCampaign @relation(fields: [campaignId], references: [id], onDelete: Cascade)
  product         ShopifyProduct @relation(fields: [productId], references: [id], onDelete: Cascade)
  timeline        Timeline? @relation(fields: [timelineId], references: [id])

  @@index([campaignId])
  @@index([status])
  @@map("product_videos")
}
```

---

## 4. Remotion Integration

### 4.1 Why Remotion?

| Feature | FFmpeg (Current) | Remotion |
|---------|------------------|----------|
| Scene stitching | ✅ Basic | ✅ Advanced |
| Transitions | Manual CLI | ✅ Declarative |
| Text overlays | Complex | ✅ React components |
| Dynamic data | Very hard | ✅ Props-based |
| Preview | None | ✅ Browser preview |
| Timeline UI | Custom build | ✅ Built-in concepts |

### 4.2 Architecture Fit

```
Current Flow:
Video Generation (Sora/Veo) → Individual Scenes → Manual Download

With Remotion:
Video Generation (Sora/Veo) → Individual Scenes → Remotion Composition → Final Video
                                                         ↓
                                              - Transitions
                                              - Text overlays
                                              - Background audio
                                              - Dynamic product data
```

### 4.3 Composition Example

```typescript
// remotion/compositions/ProductVideo.tsx
import { AbsoluteFill, Sequence, Audio } from 'remotion';

export const ProductVideoComposition: React.FC<{
  scenes: RemotionScene[];
  transitions?: TransitionConfig[];
  audio?: AudioConfig;
  overlays?: OverlayConfig[];
}> = ({ scenes, transitions, audio, overlays }) => {
  return (
    <AbsoluteFill>
      {scenes.map((scene, index) => {
        const startFrame = scenes
          .slice(0, index)
          .reduce((sum, s) => sum + s.durationInFrames, 0);

        return (
          <Sequence
            key={scene.id}
            from={startFrame}
            durationInFrames={scene.durationInFrames}
          >
            <SceneLayer
              videoUrl={scene.videoUrl}
              transition={transitions?.[index]}
            />
          </Sequence>
        );
      })}

      {/* Product overlays */}
      {overlays?.map(overlay => (
        <Sequence key={overlay.id} from={overlay.fromFrame} durationInFrames={overlay.duration}>
          <TextOverlay {...overlay} />
        </Sequence>
      ))}

      {/* Background audio */}
      {audio && <Audio src={audio.url} volume={audio.volume} />}
    </AbsoluteFill>
  );
};
```

### 4.4 Timeline Capabilities

| Feature | Description |
|---------|-------------|
| Scene Sequencing | Stitch multiple generated scenes |
| Transitions | Crossfade, wipe, slide between scenes |
| Text Overlays | Product title, price, CTAs ("Shop Now") |
| Audio | Background music, voiceover |
| Effects | Zoom, pan, color grading |
| Dynamic Data | Product metadata overlays (reviews, badges) |

### 4.5 Rendering Pipeline

**Server-Side Rendering Worker:**

```typescript
// workers/remotion-render-worker.ts
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { Worker } from 'bullmq';

export const remotionRenderWorker = new Worker(
  'remotion-render',
  async (job: Job<RemotionRenderJobData>) => {
    const { productVideoId, composition } = job.data;

    // 1. Bundle Remotion project
    const bundleLocation = await bundle({
      entryPoint: './remotion/index.ts',
    });

    // 2. Select composition
    const comp = await selectComposition({
      serveUrl: bundleLocation,
      id: 'ProductVideo',
      inputProps: composition
    });

    // 3. Render video
    const outputPath = `/tmp/product-video-${productVideoId}.mp4`;
    await renderMedia({
      composition: comp,
      serveUrl: bundleLocation,
      codec: 'h264',
      outputLocation: outputPath,
      inputProps: composition,
      onProgress: ({ progress }) => {
        job.updateProgress(Math.round(progress * 100));
      }
    });

    // 4. Upload to storage
    const videoUrl = await uploadToR2(outputPath, `product-videos/${productVideoId}.mp4`);

    // 5. Update database
    await prisma.productVideo.update({
      where: { id: productVideoId },
      data: { videoUrl, status: 'completed', completedAt: new Date() }
    });

    return { videoUrl };
  },
  { connection: redis, concurrency: 2 }
);
```

### 4.6 Rendering Costs

| Option | Cost Estimate | Best For |
|--------|---------------|----------|
| Self-hosted (EC2) | ~$0.02-0.10/video | Predictable volume |
| Remotion Lambda | ~$0.01-0.05/video | Variable/bursty load |

**Performance Notes:**
- 1 minute of 1080p video ≈ 2-5 minutes render time
- Use separate queue with limited concurrency (CPU-intensive)
- Cache bundled Remotion project between renders

---

## 5. Technical Requirements

### 5.1 New Dependencies

```json
{
  "dependencies": {
    "@shopify/shopify-api": "^9.0.0",
    "remotion": "^4.0.0",
    "@remotion/bundler": "^4.0.0",
    "@remotion/renderer": "^4.0.0",
    "@remotion/lambda": "^4.0.0",
    "fluent-ffmpeg": "^2.1.2",
    "@remotion/media-utils": "^4.0.0",
    "colorthief": "^2.4.0"
  },
  "devDependencies": {
    "@types/fluent-ffmpeg": "^2.1.24"
  }
}
```

### 5.2 Environment Variables

```env
# Existing (keep)
DATABASE_URL=...
REDIS_URL=...
BLOB_READ_WRITE_TOKEN=...
ENCRYPTION_KEY=...

# New - Shopify
SHOPIFY_APP_CLIENT_ID=your_client_id
SHOPIFY_APP_CLIENT_SECRET=your_client_secret
SHOPIFY_APP_REDIRECT_URI=https://yourdomain.com/api/shopify/callback
SHOPIFY_SCOPES=read_products,read_inventory,read_files,read_product_listings

# New - Remotion (if using Lambda)
REMOTION_AWS_ACCESS_KEY_ID=...
REMOTION_AWS_SECRET_ACCESS_KEY=...
REMOTION_AWS_REGION=us-east-1

# New - Feature Flags
FEATURE_SHOPIFY_ENABLED=true
FEATURE_REMOTION_ENABLED=true
```

### 5.3 API Endpoints

```
# Shopify Integration
POST   /api/shopify/connect              # Initiate OAuth
GET    /api/shopify/callback             # OAuth callback
POST   /api/shopify/disconnect           # Disconnect store
GET    /api/shopify/products             # List products (paginated)
POST   /api/shopify/products/sync        # Trigger product sync
GET    /api/shopify/products/:id         # Get product details

# UGC Campaigns
POST   /api/ugc/campaigns                # Create campaign
GET    /api/ugc/campaigns                # List campaigns
GET    /api/ugc/campaigns/:id            # Get campaign
PUT    /api/ugc/campaigns/:id            # Update campaign
DELETE /api/ugc/campaigns/:id            # Delete campaign
POST   /api/ugc/campaigns/:id/generate   # Generate product video

# UGC Templates
GET    /api/ugc/templates                # List templates
GET    /api/ugc/templates/:id            # Get template

# Product Videos
GET    /api/products/:id/videos          # List product videos
GET    /api/product-videos/:id           # Get product video details
POST   /api/product-videos/:id/regenerate # Regenerate
DELETE /api/product-videos/:id           # Delete

# Remotion
POST   /api/remotion/render              # Trigger render
GET    /api/remotion/render/:id/status   # Check status
POST   /api/remotion/compositions/preview # Preview
```

---

## 6. Architecture Recommendations

### 6.1 System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Frontend (Next.js)                       │
│  ┌────────────────┐  ┌────────────────┐  ┌──────────────────┐  │
│  │ Shopify OAuth  │  │ UGC Campaign   │  │ Timeline Editor  │  │
│  │ Flow           │  │ Builder        │  │ (Remotion UI)    │  │
│  └────────────────┘  └────────────────┘  └──────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                       API Layer (Next.js Routes)                 │
│  /shopify/*  │  /ugc/*  │  /remotion/*  │  /video/*             │
└─────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Job Queue (BullMQ)                          │
│  video-generation  │  product-sync  │  remotion-render          │
└─────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                         Workers                                  │
│  Video Gen (Sora/Veo)  │  Product Sync  │  Remotion Render      │
└─────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                   External Services                              │
│  Shopify API  │  Sora 2  │  Veo 3.1  │  R2/Blob Storage         │
└─────────────────────────────────────────────────────────────────┘
```

### 6.2 Implementation Phases

| Phase | Focus | Duration | Deliverable |
|-------|-------|----------|-------------|
| 1 | Shopify Integration | 3-4 weeks | Connect store, browse products |
| 2 | Product Prompts | 2-3 weeks | Generate single product scene |
| 3 | UGC Campaigns | 3 weeks | Multi-scene product videos (individual) |
| 4 | Basic Remotion | 4-5 weeks | Compile scenes into single MP4 |
| 5 | Advanced Remotion | 3-4 weeks | Transitions, overlays, audio |
| 6 | Timeline Editor | 4 weeks | Visual timeline editing |
| 7 | Optimization | 2-3 weeks | Production-ready |

**Total: 21-26 weeks (5-6 months)**

### 6.3 Challenges & Mitigations

| Challenge | Risk | Mitigation |
|-----------|------|------------|
| Shopify rate limits | High | Request queue, caching, bulk operations |
| Low-quality product images | Medium | Validation (min 1000x1000), upscaling |
| Sparse product descriptions | Medium | Multi-field extraction, manual overrides |
| Rendering costs | Medium | Remotion Lambda, resolution optimization |
| Scene visual consistency | Medium | Same preset, image references, LUTs |
| Token expiration | Low | Auto-refresh, graceful re-auth flow |

---

## 7. Open Questions

### For Product Decision

1. **Monetization**: Separate SKU for product videos or included in existing tiers?
2. **Shopify App Store**: Publish as official Shopify app? (Requires compliance review)
3. **Customization depth**: Templates-only vs. full prompt control?
4. **Video rights**: Can merchants use for paid ads (Facebook/TikTok)?

### For Technical Decision

1. **Rendering infrastructure**: Self-hosted vs. Remotion Lambda?
2. **Platform expansion**: WooCommerce, BigCommerce support?
3. **Export formats**: TikTok/Reels-optimized (9:16) in addition to 16:9?

---

## Next Steps

### Week 1: Validation

- [ ] Prototype Shopify OAuth flow with test store
- [ ] Test Sora/Veo image reference quality with product images
- [ ] Benchmark Remotion rendering (10s, 30s, 60s videos)

### Weeks 2-4: Phase 1

- [ ] Implement Shopify OAuth and token storage
- [ ] Build ShopifyClient with rate limiting
- [ ] Create database migrations
- [ ] Build product browser UI

---

*Document generated: January 2026*
*Last updated: January 2026*
