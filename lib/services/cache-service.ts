/**
 * Cache Service
 *
 * Redis-based caching for performance optimization.
 * Implements caching strategies with configurable TTL.
 */

import Redis from 'ioredis';

// Initialize Redis client
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  retryStrategy(times) {
    if (times > 3) {
      return null; // Stop retrying after 3 attempts
    }
    return Math.min(times * 50, 2000); // Exponential backoff
  },
});

redis.on('error', (err) => {
  console.error('[Redis] Connection error:', err);
});

redis.on('connect', () => {
  console.log('[Redis] Connected successfully');
});

/**
 * Cache TTL configurations (in seconds)
 */
export const CACHE_TTL = {
  PRODUCT: 4 * 60 * 60, // 4 hours for product data
  SHOP_INFO: 24 * 60 * 60, // 24 hours for shop info
  REMOTION_BUNDLE: 7 * 24 * 60 * 60, // 7 days for Remotion bundle
  VIDEO_JOB: 60 * 60, // 1 hour for video job status
} as const;

/**
 * Cache key prefixes for namespacing
 */
const CACHE_PREFIX = {
  PRODUCT: 'product:',
  SHOP: 'shop:',
  REMOTION_BUNDLE: 'remotion:bundle:',
  VIDEO_JOB: 'video:job:',
} as const;

/**
 * Get a value from cache
 */
export async function getCached<T>(key: string): Promise<T | null> {
  try {
    const value = await redis.get(key);
    if (!value) {
      return null;
    }
    return JSON.parse(value) as T;
  } catch (error) {
    console.error(`[Cache] Error getting key ${key}:`, error);
    return null;
  }
}

/**
 * Set a value in cache with TTL
 */
export async function setCached<T>(
  key: string,
  value: T,
  ttl: number = 3600
): Promise<void> {
  try {
    await redis.setex(key, ttl, JSON.stringify(value));
  } catch (error) {
    console.error(`[Cache] Error setting key ${key}:`, error);
  }
}

/**
 * Delete a value from cache
 */
export async function deleteCached(key: string): Promise<void> {
  try {
    await redis.del(key);
  } catch (error) {
    console.error(`[Cache] Error deleting key ${key}:`, error);
  }
}

/**
 * Delete all keys matching a pattern
 */
export async function deleteCachedPattern(pattern: string): Promise<void> {
  try {
    const keys = await redis.keys(pattern);
    if (keys.length > 0) {
      await redis.del(...keys);
    }
  } catch (error) {
    console.error(`[Cache] Error deleting pattern ${pattern}:`, error);
  }
}

/**
 * Get or set a cached value (cache-aside pattern)
 */
export async function getCachedOrFetch<T>(
  key: string,
  fetchFn: () => Promise<T>,
  ttl: number = 3600
): Promise<T> {
  // Try to get from cache first
  const cached = await getCached<T>(key);
  if (cached !== null) {
    return cached;
  }

  // Fetch from source
  const value = await fetchFn();

  // Store in cache for next time
  await setCached(key, value, ttl);

  return value;
}

/**
 * Product cache helpers
 */
export const ProductCache = {
  key: (productId: string) => `${CACHE_PREFIX.PRODUCT}${productId}`,

  async get(productId: string) {
    return getCached(ProductCache.key(productId));
  },

  async set(productId: string, product: any) {
    return setCached(ProductCache.key(productId), product, CACHE_TTL.PRODUCT);
  },

  async delete(productId: string) {
    return deleteCached(ProductCache.key(productId));
  },

  async invalidateStore(storeId: string) {
    return deleteCachedPattern(`${CACHE_PREFIX.PRODUCT}*:${storeId}:*`);
  },
};

/**
 * Shop info cache helpers
 */
export const ShopCache = {
  key: (shopDomain: string) => `${CACHE_PREFIX.SHOP}${shopDomain}`,

  async get(shopDomain: string) {
    return getCached(ShopCache.key(shopDomain));
  },

  async set(shopDomain: string, shopInfo: any) {
    return setCached(ShopCache.key(shopDomain), shopInfo, CACHE_TTL.SHOP_INFO);
  },

  async delete(shopDomain: string) {
    return deleteCached(ShopCache.key(shopDomain));
  },
};

/**
 * Remotion bundle cache helpers
 */
export const RemotionBundleCache = {
  key: (version: string) => `${CACHE_PREFIX.REMOTION_BUNDLE}${version}`,

  async get(version: string) {
    return getCached(RemotionBundleCache.key(version));
  },

  async set(version: string, bundleUrl: string) {
    return setCached(
      RemotionBundleCache.key(version),
      bundleUrl,
      CACHE_TTL.REMOTION_BUNDLE
    );
  },

  async delete(version: string) {
    return deleteCached(RemotionBundleCache.key(version));
  },
};

/**
 * Video job cache helpers
 */
export const VideoJobCache = {
  key: (jobId: string) => `${CACHE_PREFIX.VIDEO_JOB}${jobId}`,

  async get(jobId: string) {
    return getCached(VideoJobCache.key(jobId));
  },

  async set(jobId: string, job: any) {
    return setCached(VideoJobCache.key(jobId), job, CACHE_TTL.VIDEO_JOB);
  },

  async delete(jobId: string) {
    return deleteCached(VideoJobCache.key(jobId));
  },

  async invalidateUser(userId: string) {
    return deleteCachedPattern(`${CACHE_PREFIX.VIDEO_JOB}*:${userId}:*`);
  },
};

/**
 * Health check for Redis connection
 */
export async function isCacheHealthy(): Promise<boolean> {
  try {
    const pong = await redis.ping();
    return pong === 'PONG';
  } catch (error) {
    console.error('[Cache] Health check failed:', error);
    return false;
  }
}

/**
 * Export Redis client for direct use if needed
 */
export { redis };
