export type CharacterProfile = {
  id: string;
  name: string;
  age?: number;
  gender?: string;
  ethnicity?: string;
  physique?: string;
  face?: string;
  hair?: string;
  clothing?: string;
  signature_item?: string;
  tone?: string;
  continuity_reference?: string;
  identity_tag?: string; // Format: character:name-slug_id:uuid-prefix
  imageDataUrl?: string | null;
};

export type SoraPreset = {
  key: string;
  label: string;
  style: string;
  camera: { shot: string; lens?: string; move?: string };
  lighting?: string;
  palette?: string[];
  sound?: string;
};

export type Scene = {
  id: string;
  subject: string;
  action: string;
  duration: 4 | 8 | 12; // seconds
  imageDataUrl?: string | null;
  videoJob?: {
    id: string;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    provider: VideoProvider;
    progress?: number; // 0-100
    videoUrl?: string;
    thumbnailUrl?: string;
    errorMessage?: string;
    cost?: number;
  };
};

export type Storyboard = {
  id: string;
  userId?: string; // Optional - for guest users vs authenticated users
  presetKey: string;
  character: CharacterProfile;
  scenes: Scene[];
};

export type VideoProvider = 'sora' | 'veo' | 'ltx';

export type VideoJobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface VideoJob {
  id: string;
  userId?: string; // User who created the job (optional for guest users)
  storyboardId: string;
  sceneId: string;
  provider: VideoProvider;
  status: VideoJobStatus;
  prompt: string;
  providerJobId?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  cost?: number;
  errorMessage?: string;
  metadata?: any;
  createdAt: Date;
  completedAt?: Date;
  // Credit tracking fields
  estimatedCredits?: number;
  actualCredits?: number;
  costUSD?: number;
  usedApiKey?: boolean;
  creditReserved?: boolean;
  creditConsumed?: boolean;
}

export interface SoraGenerateRequest {
  prompt: string;
  model: 'sora-2' | 'sora-2-pro';
  size: '1280x720' | '720x1280' | '1792x1024' | '1024x1792';
  seconds: 4 | 8 | 12;
  image_reference?: string;
}

export interface VeoGenerateRequest {
  prompt: string;
  model: 'veo-3.1-generate-preview' | 'veo-3.1-fast-generate-preview';
  resolution: '720p' | '1080p';
  duration: 4 | 6 | 8;
  fps: 24;
  reference_images?: string[]; // max 3
}

/**
 * LTX Video Types (via Fal.ai)
 */
export type LtxModel = 'ltx-video-13b' | 'ltx-video-2b';

export interface LtxGenerateRequest {
  prompt: string;
  model: LtxModel;
  duration: number; // seconds (5-60)
  aspectRatio: '16:9' | '9:16' | '1:1';
  resolution: '720p' | '1080p';
  imageReference?: string; // For image-to-video
}

export interface LtxVideoResponse {
  id: string;
  status: 'IN_QUEUE' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  videoUrl?: string;
  thumbnailUrl?: string;
  error?: {
    message: string;
    code?: string;
  };
}

export interface GoogleCredentials {
  projectId: string;
  apiKey: string;
}

export interface CompiledVideo {
  id: string;
  storyboardId: string;
  scenesOrder: string[];
  finalVideoUrl?: string;
  durationSeconds?: number;
  fileSizeBytes?: number;
  createdAt: Date;
}

/**
 * API Response types for Sora and Veo integrations
 */
export interface SoraAPIResponse {
  id: string;
  status: string;
  video_url?: string;
  thumbnail_url?: string;
  output?: {
    url?: string;
    thumbnail?: string;
  };
  error?: {
    message: string;
    code?: string;
    type?: string;
  };
}

export interface VeoAPIResponse {
  name: string; // Operation name
  done: boolean;
  error?: {
    code: number;
    message: string;
    status: string;
  };
  response?: {
    videos?: Array<{
      gcsUri?: string;
      url?: string;
      mimeType?: string;
    }>;
    raiMediaFilteredReasons?: string[];
  };
}

/**
 * Mock job types for development/testing
 */
export interface MockJob {
  id: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  startTime: number;
  prompt: string;
  model: string;
}

/**
 * Video Editor Types
 */
export interface TimelineClip {
  id: string; // VideoJob ID
  position: number; // Zero-based index
  trimStart: number; // Seconds
  trimEnd: number; // Seconds
  duration: number; // Computed: trimEnd - trimStart
  sceneId: string; // Original scene from storyboard
  videoUrl: string; // Signed R2 URL (ephemeral)
}

export interface Timeline {
  id: string;
  storyboardId: string;
  userId: string;
  clips: TimelineClip[];
  totalDuration: number; // Milliseconds
  createdAt: Date;
  updatedAt: Date;
}

export interface EditSession {
  id: string;
  timelineId: string;
  userId: string;
  currentClipId?: string;
  playheadPosition: number; // Seconds
  zoomLevel: number; // 0.1 to 5.0
  lastSaved: Date;
  unsavedChanges: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface RegenerationRequest {
  id: string;
  originalClipId: string;
  newClipId?: string;
  userId: string;
  timelineId: string;
  modificationNotes: string;
  estimatedCost: number;
  actualCost?: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  providerJobId?: string;
  errorMessage?: string;
  createdAt: Date;
  completedAt?: Date;
}

export interface ExportJob {
  id: string;
  timelineId: string;
  userId: string;
  format: 'mp4' | 'webm' | 'both';
  quality: 'high' | 'medium' | 'low';
  resolution: string; // e.g., "1920x1080"
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number; // 0-100
  mp4Url?: string;
  webmUrl?: string;
  mp4Size?: number;
  webmSize?: number;
  estimatedDuration?: number;
  actualDuration?: number;
  errorMessage?: string;
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
}

/**
 * Shopify Integration Types
 */
export interface ShopifyProductImage {
  id: string;
  src: string;
  alt?: string;
  position: number;
  width?: number;
  height?: number;
}

export interface ShopifyProduct {
  id: string;
  shopifyId: string;
  title: string;
  description?: string;
  vendor?: string;
  productType?: string;
  tags?: string;
  status: 'active' | 'draft' | 'archived';
  price: number;
  compareAtPrice?: number;
  currency: string;
  inventoryCount?: number;
  images: ShopifyProductImage[];
  handle: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShopifyStore {
  id: string;
  name: string;
  domain: string;
  lastSyncedAt?: string;
}

export interface ShopifyProductsResponse {
  products: ShopifyProduct[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
  store: ShopifyStore;
}

export type ProductStatus = 'active' | 'draft' | 'archived' | '';

/**
 * UGC Campaign Types
 */
export type CampaignStatus = 'draft' | 'generating' | 'ready' | 'rendered' | 'failed';

export interface UGCSceneTemplate {
  id: string;
  name: string;
  action: string; // Template with placeholders like {product.title}
  duration: number;
  cameraHint?: string;
}

export interface UGCTemplate {
  id: string;
  name: string;
  description?: string;
  category: 'productShowcase' | 'unboxing' | 'comparison' | 'testimonial';
  sceneTemplates: UGCSceneTemplate[];
  defaultStyle?: string;
  defaultDuration: number;
  useCount: number;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TransitionType = 'none' | 'crossfade' | 'wipe-left' | 'wipe-right' | 'slide-up' | 'slide-down' | 'zoom';

export interface TransitionConfig {
  type: TransitionType;
  durationSeconds: number; // 0.25 - 1.0
}

export interface CampaignScene {
  id: string;
  templateId: string;
  templateName: string;
  action: string;
  duration: number;
  cameraHint?: string;
  videoJobId?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  status?: 'pending' | 'processing' | 'completed' | 'failed';
  errorMessage?: string;
  transition?: TransitionConfig; // Transition to next scene
}

export interface AudioConfiguration {
  trackId?: string;
  url?: string;
  volume: number; // 0-100
  fadeIn: number; // seconds
  fadeOut: number; // seconds
  customUpload: boolean;
}

export interface UGCCampaign {
  id: string;
  userId: string;
  storeId: string;
  productId: string;
  name: string;
  style?: string;
  scenes: CampaignScene[];
  overlays?: CampaignOverlay[];
  audio?: AudioConfiguration;
  status: CampaignStatus;
  templateId?: string;
  createdAt: string;
  updatedAt: string;
  product?: ShopifyProduct;
  template?: UGCTemplate;
}

export interface ExportFormatSettings {
  aspectRatio: '16:9' | '9:16' | '1:1';
  resolution: '1080p' | '720p' | '480p';
}

export interface ProductVideo {
  id: string;
  campaignId: string;
  productId: string;
  timelineId?: string;
  style?: string;
  duration?: number;
  videoUrl?: string;
  thumbnailUrl?: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  scenes: string[]; // Array of scene video URLs
  composition?: any; // Remotion composition configuration
  exportFormat?: ExportFormatSettings;
  createdAt: string;
  completedAt?: string;
}

export interface CampaignsListResponse {
  campaigns: (UGCCampaign & {
    product: {
      id: string;
      title: string;
      images: ShopifyProductImage[];
    };
    _count: {
      productVideos: number;
    };
  })[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
}

/**
 * Text Overlay Types
 */
export type OverlayPosition = 'top' | 'center' | 'bottom' | 'custom';
export type OverlayAnimation = 'none' | 'fade' | 'slide' | 'typewriter';
export type OverlayType = 'product-title' | 'price' | 'cta' | 'custom';

export interface OverlayStyle {
  fontFamily: string;
  fontSize: number;
  fontWeight: 'normal' | 'bold' | '100' | '200' | '300' | '400' | '500' | '600' | '700' | '800' | '900';
  color: string;
  textAlign: 'left' | 'center' | 'right';
  letterSpacing?: number;
  lineHeight?: number;
}

export interface OverlayBackground {
  enabled: boolean;
  color: string;
  opacity: number; // 0-1
  padding: number; // pixels
  borderRadius?: number; // pixels
}

export interface CustomOverlayPosition {
  x: number; // percentage 0-100
  y: number; // percentage 0-100
}

export interface CampaignOverlay {
  id: string;
  type: OverlayType;
  text: string; // For custom overlays, or template for predefined
  position: OverlayPosition;
  customPosition?: CustomOverlayPosition;
  style: OverlayStyle;
  animation: OverlayAnimation;
  animationDuration?: number; // seconds
  background?: OverlayBackground;
  startTime: number; // seconds from video start
  endTime: number; // seconds from video start
  sceneId?: string; // Optional: snap to specific scene
}
