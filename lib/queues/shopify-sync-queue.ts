import { Queue, Job } from 'bullmq';
import IORedis from 'ioredis';

/**
 * Shopify Product Sync Queue
 * Handles asynchronous product synchronization from Shopify stores
 */

const connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

export interface ProductSyncJobData {
  storeId: string;
  userId: string;
  shopDomain: string;
  fullSync: boolean; // true = sync all products, false = incremental
}

export interface ProductSyncProgress {
  phase: 'starting' | 'fetching' | 'upserting' | 'completed' | 'failed';
  productsProcessed: number;
  productsTotal: number;
  currentCursor?: string;
}

// Create product sync queue
export const productSyncQueue = new Queue<ProductSyncJobData>('product-sync', {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5000,
    },
    removeOnComplete: {
      age: 3600, // Keep for 1 hour
      count: 50,
    },
    removeOnFail: {
      age: 86400, // Keep for 24 hours
      count: 100,
    },
  },
});

/**
 * Add a product sync job to the queue
 */
export async function addProductSyncJob(
  data: ProductSyncJobData
): Promise<Job<ProductSyncJobData>> {
  return await productSyncQueue.add('sync-products', data, {
    jobId: `product-sync-${data.storeId}-${Date.now()}`,
  });
}

/**
 * Get sync job status
 */
export async function getSyncJobStatus(jobId: string) {
  const job = await productSyncQueue.getJob(jobId);

  if (!job) {
    return null;
  }

  const state = await job.getState();
  const progress = job.progress as ProductSyncProgress | number;

  return {
    id: job.id,
    state,
    progress,
    data: job.data,
    returnvalue: job.returnvalue,
    failedReason: job.failedReason,
  };
}

/**
 * Cancel a sync job
 */
export async function cancelSyncJob(jobId: string): Promise<void> {
  const job = await productSyncQueue.getJob(jobId);

  if (job) {
    await job.remove();
  }
}

/**
 * Get queue statistics
 */
export async function getSyncQueueStats() {
  const [waiting, active, completed, failed] = await Promise.all([
    productSyncQueue.getWaitingCount(),
    productSyncQueue.getActiveCount(),
    productSyncQueue.getCompletedCount(),
    productSyncQueue.getFailedCount(),
  ]);

  return {
    waiting,
    active,
    completed,
    failed,
    total: waiting + active + completed + failed,
  };
}
