-- CreateTable
CREATE TABLE "timelines" (
    "id" TEXT NOT NULL,
    "storyboardId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clips" JSONB NOT NULL DEFAULT '[]',
    "totalDuration" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "timelines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "edit_sessions" (
    "id" TEXT NOT NULL,
    "timelineId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "currentClipId" TEXT,
    "playheadPosition" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "zoomLevel" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "lastSaved" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unsavedChanges" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "edit_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "regeneration_requests" (
    "id" TEXT NOT NULL,
    "originalClipId" TEXT NOT NULL,
    "newClipId" TEXT,
    "userId" TEXT NOT NULL,
    "timelineId" TEXT NOT NULL,
    "modificationNotes" TEXT NOT NULL,
    "estimatedCost" DOUBLE PRECISION NOT NULL,
    "actualCost" DOUBLE PRECISION,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "providerJobId" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "regeneration_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "export_jobs" (
    "id" TEXT NOT NULL,
    "timelineId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "quality" TEXT NOT NULL,
    "resolution" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "mp4Url" TEXT,
    "webmUrl" TEXT,
    "mp4Size" BIGINT,
    "webmSize" BIGINT,
    "estimatedDuration" INTEGER,
    "actualDuration" INTEGER,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "export_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shopify_stores" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "shopDomain" TEXT NOT NULL,
    "shopName" TEXT NOT NULL,
    "accessToken" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "scopes" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shopify_stores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shopify_products" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "shopifyId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "vendor" TEXT,
    "productType" TEXT,
    "tags" TEXT,
    "status" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "compareAtPrice" DECIMAL(10,2),
    "currency" TEXT NOT NULL,
    "inventoryCount" INTEGER,
    "images" JSONB NOT NULL,
    "videos" JSONB,
    "handle" TEXT NOT NULL,
    "metafields" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shopify_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ugc_campaigns" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "style" TEXT,
    "scenes" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "templateId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ugc_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ugc_templates" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT NOT NULL,
    "sceneTemplates" JSONB NOT NULL,
    "defaultStyle" TEXT,
    "defaultDuration" INTEGER NOT NULL DEFAULT 8,
    "useCount" INTEGER NOT NULL DEFAULT 0,
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ugc_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_videos" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "timelineId" TEXT,
    "style" TEXT,
    "duration" INTEGER,
    "videoUrl" TEXT,
    "thumbnailUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "scenes" JSONB NOT NULL,
    "composition" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "product_videos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "timelines_storyboardId_key" ON "timelines"("storyboardId");

-- CreateIndex
CREATE INDEX "timelines_userId_idx" ON "timelines"("userId");

-- CreateIndex
CREATE INDEX "timelines_updatedAt_idx" ON "timelines"("updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "edit_sessions_timelineId_key" ON "edit_sessions"("timelineId");

-- CreateIndex
CREATE INDEX "edit_sessions_userId_updatedAt_idx" ON "edit_sessions"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "regeneration_requests_userId_createdAt_idx" ON "regeneration_requests"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "regeneration_requests_timelineId_idx" ON "regeneration_requests"("timelineId");

-- CreateIndex
CREATE INDEX "regeneration_requests_status_createdAt_idx" ON "regeneration_requests"("status", "createdAt");

-- CreateIndex
CREATE INDEX "regeneration_requests_originalClipId_idx" ON "regeneration_requests"("originalClipId");

-- CreateIndex
CREATE INDEX "export_jobs_userId_createdAt_idx" ON "export_jobs"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "export_jobs_timelineId_createdAt_idx" ON "export_jobs"("timelineId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "export_jobs_status_createdAt_idx" ON "export_jobs"("status", "createdAt");

-- CreateIndex
CREATE INDEX "shopify_stores_userId_idx" ON "shopify_stores"("userId");

-- CreateIndex
CREATE INDEX "shopify_stores_shopDomain_idx" ON "shopify_stores"("shopDomain");

-- CreateIndex
CREATE UNIQUE INDEX "shopify_stores_userId_shopDomain_key" ON "shopify_stores"("userId", "shopDomain");

-- CreateIndex
CREATE INDEX "shopify_products_storeId_idx" ON "shopify_products"("storeId");

-- CreateIndex
CREATE INDEX "shopify_products_status_idx" ON "shopify_products"("status");

-- CreateIndex
CREATE INDEX "shopify_products_title_idx" ON "shopify_products"("title");

-- CreateIndex
CREATE UNIQUE INDEX "shopify_products_storeId_shopifyId_key" ON "shopify_products"("storeId", "shopifyId");

-- CreateIndex
CREATE INDEX "ugc_campaigns_userId_createdAt_idx" ON "ugc_campaigns"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "ugc_campaigns_storeId_idx" ON "ugc_campaigns"("storeId");

-- CreateIndex
CREATE INDEX "ugc_campaigns_productId_idx" ON "ugc_campaigns"("productId");

-- CreateIndex
CREATE INDEX "ugc_campaigns_status_idx" ON "ugc_campaigns"("status");

-- CreateIndex
CREATE INDEX "ugc_campaigns_templateId_idx" ON "ugc_campaigns"("templateId");

-- CreateIndex
CREATE INDEX "ugc_templates_category_idx" ON "ugc_templates"("category");

-- CreateIndex
CREATE INDEX "ugc_templates_isPublic_idx" ON "ugc_templates"("isPublic");

-- CreateIndex
CREATE INDEX "ugc_templates_useCount_idx" ON "ugc_templates"("useCount" DESC);

-- CreateIndex
CREATE INDEX "product_videos_campaignId_idx" ON "product_videos"("campaignId");

-- CreateIndex
CREATE INDEX "product_videos_productId_idx" ON "product_videos"("productId");

-- CreateIndex
CREATE INDEX "product_videos_timelineId_idx" ON "product_videos"("timelineId");

-- CreateIndex
CREATE INDEX "product_videos_status_idx" ON "product_videos"("status");

-- CreateIndex
CREATE INDEX "product_videos_createdAt_idx" ON "product_videos"("createdAt" DESC);

-- AddForeignKey
ALTER TABLE "timelines" ADD CONSTRAINT "timelines_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timelines" ADD CONSTRAINT "timelines_storyboardId_fkey" FOREIGN KEY ("storyboardId") REFERENCES "storyboards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "edit_sessions" ADD CONSTRAINT "edit_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "edit_sessions" ADD CONSTRAINT "edit_sessions_timelineId_fkey" FOREIGN KEY ("timelineId") REFERENCES "timelines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regeneration_requests" ADD CONSTRAINT "regeneration_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regeneration_requests" ADD CONSTRAINT "regeneration_requests_timelineId_fkey" FOREIGN KEY ("timelineId") REFERENCES "timelines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_timelineId_fkey" FOREIGN KEY ("timelineId") REFERENCES "timelines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shopify_stores" ADD CONSTRAINT "shopify_stores_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shopify_products" ADD CONSTRAINT "shopify_products_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "shopify_stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ugc_campaigns" ADD CONSTRAINT "ugc_campaigns_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ugc_campaigns" ADD CONSTRAINT "ugc_campaigns_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "shopify_stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ugc_campaigns" ADD CONSTRAINT "ugc_campaigns_productId_fkey" FOREIGN KEY ("productId") REFERENCES "shopify_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ugc_campaigns" ADD CONSTRAINT "ugc_campaigns_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "ugc_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_videos" ADD CONSTRAINT "product_videos_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "ugc_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_videos" ADD CONSTRAINT "product_videos_productId_fkey" FOREIGN KEY ("productId") REFERENCES "shopify_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_videos" ADD CONSTRAINT "product_videos_timelineId_fkey" FOREIGN KEY ("timelineId") REFERENCES "timelines"("id") ON DELETE SET NULL ON UPDATE CASCADE;
