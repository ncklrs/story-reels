import { Job, Worker } from 'bullmq';
import { ProductSyncJobData, ProductSyncProgress, productSyncQueue } from '../lib/queues/shopify-sync-queue';
import { ShopifyClient } from '../lib/integrations/shopify';
import { prisma } from '../lib/db';
import { decryptApiKey } from '../lib/encryption';
import { createLogger } from '../lib/logger';
import IORedis from 'ioredis';

/**
 * Shopify Product Sync Worker
 * Processes product sync jobs from BullMQ queue
 */

const logger = createLogger({ service: 'shopify-sync-worker' });

const connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

/**
 * Main job processor
 */
async function processProductSyncJob(job: Job<ProductSyncJobData>): Promise<void> {
  const jobLogger = logger.child({
    jobId: job.id,
    storeId: job.data.storeId,
    shopDomain: job.data.shopDomain,
  });

  jobLogger.info('Starting product sync job');

  try {
    // Update progress to starting
    await job.updateProgress({
      phase: 'starting',
      productsProcessed: 0,
      productsTotal: 0,
    } as ProductSyncProgress);

    // Fetch store from database
    const store = await prisma.shopifyStore.findUnique({
      where: { id: job.data.storeId },
    });

    if (!store) {
      throw new Error(`Store ${job.data.storeId} not found`);
    }

    if (!store.isActive) {
      throw new Error(`Store ${job.data.storeId} is not active`);
    }

    // Decrypt access token
    const accessToken = await decryptApiKey(store.accessToken);
    const shopifyClient = new ShopifyClient(store.shopDomain, accessToken);

    // Fetch all products with pagination
    let cursor: string | undefined = undefined;
    let hasMore = true;
    let totalProcessed = 0;
    const productsToUpsert: any[] = [];

    await job.updateProgress({
      phase: 'fetching',
      productsProcessed: 0,
      productsTotal: 0,
    } as ProductSyncProgress);

    while (hasMore) {
      jobLogger.debug('Fetching products page', { cursor });

      const response = await shopifyClient.getProducts(cursor, 50);

      // Process products
      for (const product of response.products) {
        productsToUpsert.push({
          storeId: store.id,
          shopifyId: product.id,
          title: product.title,
          description: product.description,
          vendor: product.vendor,
          productType: product.productType,
          tags: product.tags.join(','),
          status: product.status.toLowerCase(),
          price: parseFloat(product.price),
          compareAtPrice: product.compareAtPrice ? parseFloat(product.compareAtPrice) : null,
          currency: product.currency,
          inventoryCount: product.inventoryCount,
          images: product.images,
          videos: product.videos.length > 0 ? product.videos : null,
          handle: product.handle,
          metafields: product.metafields.length > 0 ? product.metafields : null,
        });

        totalProcessed++;
      }

      // Update progress
      await job.updateProgress({
        phase: 'fetching',
        productsProcessed: totalProcessed,
        productsTotal: totalProcessed,
        currentCursor: cursor,
      } as ProductSyncProgress);

      hasMore = response.pageInfo.hasNextPage;
      cursor = response.pageInfo.endCursor;

      jobLogger.debug('Products page fetched', {
        fetched: response.products.length,
        totalProcessed,
        hasMore,
      });
    }

    // Upsert products to database
    jobLogger.info('Upserting products to database', { count: productsToUpsert.length });

    await job.updateProgress({
      phase: 'upserting',
      productsProcessed: 0,
      productsTotal: productsToUpsert.length,
    } as ProductSyncProgress);

    // Batch upsert products
    for (let i = 0; i < productsToUpsert.length; i++) {
      const product = productsToUpsert[i];

      await prisma.shopifyProduct.upsert({
        where: {
          storeId_shopifyId: {
            storeId: store.id,
            shopifyId: product.shopifyId,
          },
        },
        update: {
          title: product.title,
          description: product.description,
          vendor: product.vendor,
          productType: product.productType,
          tags: product.tags,
          status: product.status,
          price: product.price,
          compareAtPrice: product.compareAtPrice,
          currency: product.currency,
          inventoryCount: product.inventoryCount,
          images: product.images,
          videos: product.videos,
          handle: product.handle,
          metafields: product.metafields,
          updatedAt: new Date(),
        },
        create: product,
      });

      // Update progress every 10 products
      if (i % 10 === 0 || i === productsToUpsert.length - 1) {
        await job.updateProgress({
          phase: 'upserting',
          productsProcessed: i + 1,
          productsTotal: productsToUpsert.length,
        } as ProductSyncProgress);
      }
    }

    // Update store's lastSyncedAt timestamp
    await prisma.shopifyStore.update({
      where: { id: store.id },
      data: { lastSyncedAt: new Date() },
    });

    // Mark as completed
    await job.updateProgress({
      phase: 'completed',
      productsProcessed: productsToUpsert.length,
      productsTotal: productsToUpsert.length,
    } as ProductSyncProgress);

    jobLogger.info('Product sync completed successfully', {
      productsProcessed: productsToUpsert.length,
    });
  } catch (error: any) {
    jobLogger.error('Product sync failed', error, {
      errorMessage: error.message,
    });

    await job.updateProgress({
      phase: 'failed',
      productsProcessed: 0,
      productsTotal: 0,
    } as ProductSyncProgress);

    // Re-throw error so BullMQ can handle retries
    throw error;
  }
}

/**
 * Create and start the worker
 */
const worker = new Worker<ProductSyncJobData>('product-sync', processProductSyncJob, {
  connection,
  concurrency: 1, // Process one sync at a time to avoid overwhelming Shopify API
  limiter: {
    max: 5, // Max 5 jobs
    duration: 60000, // Per minute
  },
});

// Event handlers
worker.on('completed', (job) => {
  logger.info('Product sync job completed', {
    jobId: job.id,
    storeId: job.data.storeId,
  });
});

worker.on('failed', (job, err) => {
  logger.error('Product sync job failed', err, {
    jobId: job?.id,
    storeId: job?.data?.storeId,
    attemptsMade: job?.attemptsMade,
  });
});

worker.on('error', (err) => {
  logger.error('Shopify sync worker error', err);
});

// Graceful shutdown
const gracefulShutdown = async (signal: string) => {
  logger.info(`Received ${signal}, shutting down gracefully`);

  try {
    await worker.close();
    logger.info('Shopify sync worker closed successfully');
    process.exit(0);
  } catch (error: any) {
    logger.error('Error during shutdown', error);
    process.exit(1);
  }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

logger.info('Shopify product sync worker started');

// Handle unhandled rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled rejection', reason as any, {
    promise: promise.toString(),
  });
});
